export type HubReport = {
  id: string
  title: string
  content: string
  status: string
  xpAwarded: number
  sessionDate: string
  createdAt: string
  characterName: string
  authorName: string
  reviewedByName: string | null
  sessionTitle: string | null
}

export type HubCampaign = {
  id: string
  slug: string
  name: string
  reports: HubReport[]
}
