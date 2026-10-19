import {
    Bike,
    BookOpen,
    Camera,
    ChefHat,
    Coffee,
    Dices,
    Flower2,
    Footprints,
    Heart,
    Mountain,
    Music,
    Palette,
    Waves,
} from 'lucide-react'

type HobbyIconProps = { hobby: string; size?: number }

const HobbyIcon = ({ hobby, size = 15 }: HobbyIconProps) => {
    if (hobby === 'Hiking') return <Mountain size={size} />
    if (hobby === 'Photography') return <Camera size={size} />
    if (hobby === 'Coffee') return <Coffee size={size} />
    if (hobby === 'Cycling') return <Bike size={size} />
    if (hobby === 'Running') return <Footprints size={size} />
    if (hobby === 'Yoga') return <Flower2 size={size} />
    if (hobby === 'Cooking') return <ChefHat size={size} />
    if (hobby === 'Music') return <Music size={size} />
    if (hobby === 'Art') return <Palette size={size} />
    if (hobby === 'Board games') return <Dices size={size} />
    if (hobby === 'Surfing') return <Waves size={size} />
    if (hobby === 'Reading') return <BookOpen size={size} />
    return <Heart size={size} />
}

export default HobbyIcon
