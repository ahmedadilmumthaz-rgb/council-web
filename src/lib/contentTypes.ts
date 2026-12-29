import type { AnnouncementType } from './types';

// Public notices are official announcements that require public attention:
// applications, deadlines, tenders and consultation periods. Other announcement
// types are general official information from the Council.
export const PUBLIC_NOTICE_TYPES: readonly AnnouncementType[] = ['notices', 'procurement_tender'];

export function isPublicNotice(type: AnnouncementType): boolean {
  return PUBLIC_NOTICE_TYPES.includes(type);
}
