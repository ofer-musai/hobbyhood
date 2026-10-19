import type { HobbyGroup } from '../../api/communityApi'

export interface GroupCardProps {
    group: HobbyGroup
    compact?: boolean
    active?: boolean
    onHoverChange?: (hovered: boolean) => void
    onFocusChange?: (focused: boolean) => void
}
