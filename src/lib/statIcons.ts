import {
  Briefcase,
  Building2,
  Globe2,
  GraduationCap,
  HeartHandshake,
  Home,
  Landmark,
  Map,
  Store,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

// Curated icons for the Home page island statistic cards. The `key` values are
// stored in the database and validated by the admin API.
export const STAT_ICONS: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'users', label: 'Population / community', icon: Users },
  { key: 'user-round', label: 'Person / demographics', icon: UserRound },
  { key: 'users-round', label: 'Group / workforce', icon: UsersRound },
  { key: 'store', label: 'Business / shop', icon: Store },
  { key: 'globe', label: 'Globe / foreign residents', icon: Globe2 },
  { key: 'home', label: 'Households / home', icon: Home },
  { key: 'map', label: 'Land area / map', icon: Map },
  { key: 'building', label: 'Building', icon: Building2 },
  { key: 'briefcase', label: 'Employment / briefcase', icon: Briefcase },
  { key: 'landmark', label: 'Landmark / institution', icon: Landmark },
  { key: 'heart', label: 'Community / heart', icon: HeartHandshake },
  { key: 'graduation', label: 'Education', icon: GraduationCap },
];

export function statIcon(key: string): LucideIcon {
  return STAT_ICONS.find((entry) => entry.key === key)?.icon ?? Users;
}
