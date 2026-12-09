using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace tic_tac.domain.service;

/// <summary>
/// Проверяет короткоживущий HMAC-токен, выпущенный dnd-club для входа в t21.
/// Формат: base64url(payload).base64url(HMACSHA256(payload, secret)).
/// </summary>
public class T21TokenService
{
    private const string PlaceholderSecret = "change-me-to-a-random-secret";
    private const int MinSecretLength = 16;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly string? _secret;

    public T21TokenService(IConfiguration configuration)
    {
        _secret = ResolveSecret(configuration);
    }

    public bool IsConfigured => !string.IsNullOrEmpty(_secret);

    public bool TryValidate(string? token, out T21TokenPayload payload)
    {
        payload = new T21TokenPayload();

        if (!IsConfigured || string.IsNullOrWhiteSpace(token))
            return false;

        var parts = token.Split('.');
        if (parts.Length != 2 || parts[0].Length == 0 || parts[1].Length == 0)
            return false;

        try
        {
            var expected = ComputeSignature(parts[0]);
            if (!CryptographicOperations.FixedTimeEquals(
                    Encoding.ASCII.GetBytes(expected),
                    Encoding.ASCII.GetBytes(parts[1])))
            {
                return false;
            }

            var json = Base64UrlDecode(parts[0]);
            var parsed = JsonSerializer.Deserialize<T21TokenPayload>(json, JsonOptions);
            if (parsed == null || string.IsNullOrWhiteSpace(parsed.Login))
                return false;

            if (parsed.Exp <= DateTimeOffset.UtcNow.ToUnixTimeSeconds())
                return false;

            payload = parsed;
            return true;
        }
        catch
        {
            return false;
        }
    }

    private string ComputeSignature(string payloadSegment)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_secret!));
        var hash = hmac.ComputeHash(Encoding.ASCII.GetBytes(payloadSegment));
        return Base64UrlEncode(hash);
    }

    private static string? ResolveSecret(IConfiguration configuration)
    {
        var secret = configuration["T21_AUTH_SECRET"];
        if (!IsUsable(secret))
            secret = configuration["NEXTAUTH_SECRET"];

        return IsUsable(secret) ? secret : null;
    }

    private static bool IsUsable(string? secret)
    {
        return !string.IsNullOrWhiteSpace(secret)
               && secret != PlaceholderSecret
               && secret.Length >= MinSecretLength;
    }

    private static string Base64UrlEncode(byte[] bytes)
    {
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    private static byte[] Base64UrlDecode(string value)
    {
        var normalized = value.Replace('-', '+').Replace('_', '/');
        switch (normalized.Length % 4)
        {
            case 2:
                normalized += "==";
                break;
            case 3:
                normalized += "=";
                break;
            case 1:
                throw new FormatException("Invalid base64url length");
        }

        return Convert.FromBase64String(normalized);
    }
}

public class T21TokenPayload
{
    public string Login { get; set; } = string.Empty;
    public string? Sub { get; set; }
    public long Iat { get; set; }
    public long Exp { get; set; }
}
