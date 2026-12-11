import { matHomeOutline, matExploreOutline, matWorkOutline, matNotificationsOutline, matBookmarkOutline, matChatOutline, matCorporateFareOutline, matStarOutline, matSettingsOutline } from '@ng-icons/material-symbols/outline';

/** The workspace menu, shared by the desktop sidebar and the mobile bottom nav. */
export const NAV_ITEMS = [
  { label: 'Home', icon: 'matHomeOutline', route: '/' },
  { label: 'Explore', icon: 'matExploreOutline', route: '/explore' },
  { label: 'Jobs', icon: 'matWorkOutline', route: '/jobs' },
  { label: 'Notif', icon: 'matNotificationsOutline', route: '/notif' },
  { label: 'Saved', icon: 'matBookmarkOutline', route: '/saved' },
  { label: 'Chat', icon: 'matChatOutline', route: '/chat' },
  { label: 'Teams', icon: 'matCorporateFareOutline', route: '/teams' },
  { label: 'Premium', icon: 'matStarOutline', route: '/premium' },
  { label: 'Setting', icon: 'matSettingsOutline', route: '/setting' },
];

export const NAV_ICONS = { matHomeOutline, matExploreOutline, matWorkOutline, matNotificationsOutline, matBookmarkOutline, matChatOutline, matCorporateFareOutline, matStarOutline, matSettingsOutline };
