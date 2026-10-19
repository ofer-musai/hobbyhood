export interface Profile {
    id: number
    name: string
    email?: string
    bio: string
    location: string
    latitude: number
    longitude: number
    avatar: string
    hobbies: string[]
}

export interface ProfileInput {
    name: string
    bio: string
    location: string
    latitude: number
    longitude: number
    hobbies: string[]
}

export interface GroupTime {
    id: number
    startsAtUtc: string
    timeZoneId: string
    durationMinutes: number
    status: 'proposed' | 'confirmed' | 'cancelled'
}

export interface HobbyGroup {
    id: number
    name: string
    description: string
    hobby: string
    location: string
    latitude: number
    longitude: number
    owner: Profile
    memberCount: number
    membershipStatus: 'none' | 'pending' | 'member' | 'owner'
    distance: number
    timeOptions: GroupTime[]
}

export interface GroupDetail {
    group: HobbyGroup
    members: Profile[]
    requests: Profile[]
}

export interface GroupMeetup extends GroupTime {
    proposedBy: Profile
    notes: string
    revision: number
    goingCount: number
    isGoing: boolean
}

export interface ChatMessage {
    id: number
    author: Profile
    text: string
    createdAtUtc: string
}

export interface ChatPage {
    messages: ChatMessage[]
    hasMore: boolean
}

export class ApiError extends Error {
    status: number
    constructor(message: string, status: number) {
        super(message)
        this.status = status
    }
}

export async function communityApi<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`/api/community/${path}`, {
        ...options,
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            'X-Community-Request': '1',
            ...options.headers,
        },
    })
    if (!response.ok) {
        const body = await response.json().catch(() => ({}))
        throw new ApiError(
            body.message ??
                (response.status === 429
                    ? 'Too many attempts. Please try again in a minute.'
                    : response.status === 401
                      ? 'Please sign in to continue.'
                      : 'Something went wrong. Please try again.'),
            response.status,
        )
    }
    return response.status === 204 ? (undefined as T) : response.json()
}

export const defaultHobbies = [
    'Hiking',
    'Photography',
    'Coffee',
    'Cycling',
    'Running',
    'Yoga',
    'Cooking',
    'Music',
    'Art',
    'Board games',
    'Surfing',
    'Reading',
]
export const locations = [
    { name: 'Florentin, Tel Aviv', latitude: 32.0567, longitude: 34.77 },
    { name: 'Neve Tzedek, Tel Aviv', latitude: 32.0618, longitude: 34.7657 },
    { name: 'Lev HaIr, Tel Aviv', latitude: 32.0672, longitude: 34.774 },
    { name: 'Old North, Tel Aviv', latitude: 32.087, longitude: 34.778 },
    { name: 'Jaffa, Tel Aviv', latitude: 32.0502, longitude: 34.7542 },
    { name: 'Ramat Gan', latitude: 32.082, longitude: 34.813 },
    { name: 'Jerusalem', latitude: 31.7683, longitude: 35.2137 },
    { name: 'Haifa', latitude: 32.794, longitude: 34.9896 },
    { name: 'London', latitude: 51.5074, longitude: -0.1278 },
    { name: 'New York', latitude: 40.7128, longitude: -74.006 },
]

export const emptyProfile: ProfileInput = {
    name: '',
    bio: '',
    location: locations[0].name,
    latitude: locations[0].latitude,
    longitude: locations[0].longitude,
    hobbies: ['Hiking', 'Coffee'],
}
