using Microsoft.EntityFrameworkCore;
using tic_tac.datasource;
using tic_tac.datasource.model;
using tic_tac.domain.model;

namespace tic_tac.domain.service;

public class UserService : IUserService
{
    private readonly AppDbContext _dbContext;

    public UserService(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public bool Register(string login, string password)
    {
        if (string.IsNullOrWhiteSpace(login) || string.IsNullOrWhiteSpace(password))
            return false;

        if (_dbContext.Users.Any(u => u.Login == login))
            return false;

        var user = new UserModel
        {
            Id = Guid.NewGuid(),
            Login = login,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Users.Add(user);
        _dbContext.SaveChanges();
        return true;
    }

    public Guid? Authorize(string login, string password)
    {
        var userModel = _dbContext.Users.FirstOrDefault(u => u.Login == login);
        if (userModel == null)
            return null;

        // Пользователи, созданные через SSO, не имеют пароля.
        // Пустой хеш никогда не должен пускать по Basic-Auth.
        if (string.IsNullOrEmpty(userModel.PasswordHash))
            return null;

        if (!BCrypt.Net.BCrypt.Verify(password, userModel.PasswordHash))
            return null;

        return userModel.Id;
    }

    public User? GetById(Guid id)
    {
        var userModel = _dbContext.Users.Find(id);
        if (userModel == null)
            return null;

        return new User(userModel.Id, userModel.Login);
    }

    /// <summary>
    /// Вход по подписанному токену dnd-club. Пароль существующего
    /// пользователя не меняется: SSO только связывает аккаунты по нику.
    /// </summary>
    public User? LoginWithSso(string login)
    {
        if (string.IsNullOrWhiteSpace(login))
            return null;

        login = login.Trim();
        if (login.Length > 64)
            return null;

        var existing = _dbContext.Users.FirstOrDefault(u => u.Login == login);
        if (existing != null)
            return new User(existing.Id, existing.Login);

        var user = new UserModel
        {
            Id = Guid.NewGuid(),
            Login = login,
            PasswordHash = "",
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Users.Add(user);
        try
        {
            _dbContext.SaveChanges();
        }
        catch (DbUpdateException)
        {
            // Параллельный первый вход мог успеть создать того же пользователя.
            _dbContext.Entry(user).State = EntityState.Detached;
            var raced = _dbContext.Users.FirstOrDefault(u => u.Login == login);
            if (raced == null)
                throw;
            return new User(raced.Id, raced.Login);
        }

        return new User(user.Id, user.Login);
    }
}
