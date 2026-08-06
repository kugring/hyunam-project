import { Navigate, type RouteObject } from 'react-router-dom';
import { DesignGalleryPage } from '@/pages/dev/design-gallery-page';
import { JraumCartPage } from '@/pages/jraum/cart-page';
import { JraumCashRequestPage } from '@/pages/jraum/cash-request-page';
import { JraumCompletePage } from '@/pages/jraum/complete-page';
import { JraumMenuPage } from '@/pages/jraum/menu-page';
import { JraumPaymentPage } from '@/pages/jraum/payment-page';
import { JraumPinPage } from '@/pages/jraum/pin-page';
import { JraumProcessingPage } from '@/pages/jraum/processing-page';
import { JraumReviewPage } from '@/pages/jraum/review-page';
import { JraumStartPage } from '@/pages/jraum/start-page';
import { KeeperAccountsPage } from '@/pages/jraum/keeper/accounts-page';
import { KeeperCashRequestsPage } from '@/pages/jraum/keeper/cash-requests-page';
import { KeeperDashboardPage } from '@/pages/jraum/keeper/dashboard-page';
import { KeeperLedgerPage } from '@/pages/jraum/keeper/ledger-page';
import { KeeperOrderDetailPage } from '@/pages/jraum/keeper/order-detail-page';
import { KeeperOrdersPage } from '@/pages/jraum/keeper/orders-page';
import { KeeperPointChargesPage } from '@/pages/jraum/keeper/point-charges-page';
import { KeeperAuditPage } from '@/pages/jraum/keeper/audit-page';
import { KeeperLoginPage } from '@/pages/jraum/keeper/login-page';
import { KeeperMenusPage } from '@/pages/jraum/keeper/menus-page';
import { KeeperOptionsPage } from '@/pages/jraum/keeper/options-page';
import { KeeperPromotionsPage } from '@/pages/jraum/keeper/promotions-page';
import { KeeperSettingsPage } from '@/pages/jraum/keeper/settings-page';
import { AccountDeletedPage } from '@/pages/auth/account-deleted-page';
import { AuthCallbackPage } from '@/pages/auth/callback-page';
import { ErrorPage } from '@/pages/auth/error-page';
import { ForbiddenPage } from '@/pages/auth/forbidden-page';
import { LoginPage } from '@/pages/auth/login-page';
import { MePage } from '@/pages/auth/me-page';
import {
  ChurchAboutIndexPage,
  ChurchAboutLayout,
  ChurchAboutLocationPage,
  ChurchAboutPastorPage,
  ChurchAboutPeoplePage,
  ChurchAboutServicesPage,
} from '@/pages/church/about-pages';
import { ChurchBulletinViewerPage, ChurchBulletinsListPage } from '@/pages/church/bulletins-pages';
import {
  ChurchCommunityDetailPage,
  ChurchCommunityEditPage,
  ChurchCommunityListPage,
  ChurchCommunityWritePage,
} from '@/pages/church/community-pages';
import { ChurchGalleriesListPage, ChurchGalleryDetailPage } from '@/pages/church/galleries-pages';
import { ChurchHomePage } from '@/pages/church/home-page';
import {
  ChurchSermonDetailPage,
  ChurchSermonsListPage,
  ChurchSpecialEventDetailPage,
  ChurchSpecialEventsListPage,
} from '@/pages/church/media-pages';
import {
  ChurchDepartmentDetailPage,
  ChurchDepartmentsListPage,
} from '@/pages/church/departments-pages';
import { ManageAuditPage } from '@/pages/church/manage/audit-page';
import {
  ManageBulletinsPage,
  ManageCommunityPage,
  ManageGalleriesPage,
  ManageMediaPage,
  ManageNoticesPage,
  ManageResourcesPage,
} from '@/pages/church/manage/content-pages';
import { ManageDashboardPage } from '@/pages/church/manage/dashboard-page';
import { ManageDepartmentsPage, ManageOthersPage } from '@/pages/church/manage/org-pages';
import { ManagePermissionsPage } from '@/pages/church/manage/permissions-page';
import { ManagePositionsPage } from '@/pages/church/manage/positions-page';
import { ManageUserDetailPage, ManageUsersPage } from '@/pages/church/manage/users-pages';
import { ChurchNoticeDetailPage, ChurchNoticesListPage } from '@/pages/church/notices-pages';
import { ChurchOtherDetailPage, ChurchOthersListPage } from '@/pages/church/others-pages';
import { ChurchResourceDetailPage, ChurchResourcesListPage } from '@/pages/church/resources-pages';
import { PlaceholderPage } from '@/pages/placeholder-page';
import { ChurchShell } from '@/shells/church-shell';
import { KeeperShell } from '@/shells/keeper-shell';
import { KioskShell } from '@/shells/kiosk-shell';
import { ManageShell } from '@/shells/manage-shell';
import { WorshipShell } from '@/shells/worship-shell';

function page(title: string, shell: string) {
  return <PlaceholderPage title={title} shell={shell} />;
}

/**
 * 화면목록·계층구조 경로 등록.
 * 개별 화면 조립은 P6, 실 API는 P7.
 */

/** 라우트 트리에서 absolute path 목록을 모은다. `*`·검수 `/dev`는 제외하지 않는다(검증기가 걸러 씀). */
export function collectAbsolutePaths(routes: RouteObject[], parent = ''): string[] {
  const out: string[] = [];
  for (const route of routes) {
    if (route.path === '*') continue;

    let abs: string;
    if (route.index) {
      abs = parent || '/';
    } else if (!route.path) {
      continue;
    } else if (route.path.startsWith('/')) {
      abs = route.path;
    } else {
      abs = `${parent.replace(/\/$/, '')}/${route.path}`;
    }
    abs = abs.replace(/\/{2,}/g, '/') || '/';
    out.push(abs);

    if (route.children?.length) {
      out.push(...collectAbsolutePaths(route.children, abs));
    }
  }
  return [...new Set(out)];
}

export const appRoutes: RouteObject[] = [
  { path: '/', element: <Navigate to="/church" replace /> },
  { path: '/dev', element: <DesignGalleryPage /> },

  { path: '/login', element: <LoginPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  { path: '/403', element: <ForbiddenPage /> },
  { path: '/account-deleted', element: <AccountDeletedPage /> },
  { path: '/error', element: <ErrorPage /> },
  { path: '/me', element: <MePage /> },

  {
    path: '/church/manage',
    element: <ManageShell />,
    children: [
      { index: true, element: <ManageDashboardPage /> },
      { path: 'users', element: <ManageUsersPage /> },
      { path: 'users/:id', element: <ManageUserDetailPage /> },
      { path: 'positions', element: <ManagePositionsPage /> },
      { path: 'permissions', element: <ManagePermissionsPage /> },
      { path: 'notices', element: <ManageNoticesPage /> },
      { path: 'community', element: <ManageCommunityPage /> },
      { path: 'bulletins', element: <ManageBulletinsPage /> },
      { path: 'media', element: <ManageMediaPage /> },
      { path: 'resources', element: <ManageResourcesPage /> },
      { path: 'galleries', element: <ManageGalleriesPage /> },
      { path: 'departments', element: <ManageDepartmentsPage /> },
      { path: 'others', element: <ManageOthersPage /> },
      { path: 'audit', element: <ManageAuditPage /> },
    ],
  },

  {
    path: '/church',
    element: <ChurchShell />,
    children: [
      { index: true, element: <ChurchHomePage /> },
      {
        path: 'about',
        element: <ChurchAboutLayout />,
        children: [
          { index: true, element: <ChurchAboutIndexPage /> },
          { path: 'pastor', element: <ChurchAboutPastorPage /> },
          { path: 'services', element: <ChurchAboutServicesPage /> },
          { path: 'people', element: <ChurchAboutPeoplePage /> },
          { path: 'location', element: <ChurchAboutLocationPage /> },
        ],
      },
      { path: 'notices', element: <ChurchNoticesListPage /> },
      { path: 'notices/:id', element: <ChurchNoticeDetailPage /> },
      { path: 'community', element: <ChurchCommunityListPage /> },
      { path: 'community/write', element: <ChurchCommunityWritePage /> },
      { path: 'community/:id/edit', element: <ChurchCommunityEditPage /> },
      { path: 'community/:id', element: <ChurchCommunityDetailPage /> },
      { path: 'bulletins', element: <ChurchBulletinsListPage /> },
      { path: 'bulletins/:id', element: <ChurchBulletinViewerPage /> },
      { path: 'sermons', element: <ChurchSermonsListPage /> },
      { path: 'sermons/:id', element: <ChurchSermonDetailPage /> },
      { path: 'special-events', element: <ChurchSpecialEventsListPage /> },
      { path: 'special-events/:id', element: <ChurchSpecialEventDetailPage /> },
      { path: 'resources', element: <ChurchResourcesListPage /> },
      { path: 'resources/:id', element: <ChurchResourceDetailPage /> },
      { path: 'galleries', element: <ChurchGalleriesListPage /> },
      { path: 'galleries/:id', element: <ChurchGalleryDetailPage /> },
      { path: 'departments', element: <ChurchDepartmentsListPage /> },
      { path: 'departments/:id', element: <ChurchDepartmentDetailPage /> },
      { path: 'others', element: <ChurchOthersListPage /> },
      { path: 'others/:id', element: <ChurchOtherDetailPage /> },
    ],
  },

  {
    path: '/worship',
    element: <WorshipShell />,
    children: [
      { index: true, element: page('Worship 홈', 'Worship') },
      { path: 'manage/praises', element: page('찬양팀 관리', 'Worship') },
      { path: 'manage/choirs', element: page('성가대 관리', 'Worship') },
      { path: 'praises/:id', element: page('Praise 상세', 'Worship') },
      { path: 'praises/:id/setlists', element: page('콘티 목록', 'Worship') },
      { path: 'praises/:id/setlists/new', element: page('콘티 생성', 'Worship') },
      { path: 'praises/:id/setlists/:setlistId', element: page('콘티 상세', 'Worship') },
      { path: 'praises/:id/setlists/:setlistId/edit', element: page('콘티 편집', 'Worship') },
      { path: 'praises/:id/lineups', element: page('편성 목록', 'Worship') },
      { path: 'praises/:id/lineups/:lineupId', element: page('편성 작성·수정', 'Worship') },
      { path: 'praises/:id/members', element: page('구성원 관리', 'Worship') },
      { path: 'praises/:id/songs', element: page('곡 라이브러리', 'Worship') },
      { path: 'praises/:id/practice/:practiceRoomId', element: page('연습방', 'Worship') },
      { path: 'choirs/:id', element: page('Choir 상세', 'Worship') },
      { path: 'choirs/:id/setlists', element: page('성가대 콘티 목록', 'Worship') },
      { path: 'choirs/:id/setlists/:setlistId', element: page('성가대 콘티 상세', 'Worship') },
      { path: 'choirs/:id/setlists/:setlistId/edit', element: page('성가대 콘티 편집', 'Worship') },
      { path: 'choirs/:id/lineups', element: page('성가대 편성 목록', 'Worship') },
      { path: 'choirs/:id/lineups/:lineupId', element: page('성부 편성', 'Worship') },
      { path: 'choirs/:id/members', element: page('성가대 구성원 관리', 'Worship') },
      { path: 'choirs/:id/practice/:practiceRoomId', element: page('성가대 연습방', 'Worship') },
    ],
  },

  {
    path: '/jraum/keeper',
    element: <KeeperShell />,
    children: [
      { index: true, element: <KeeperDashboardPage /> },
      { path: 'login', element: <KeeperLoginPage /> },
      { path: 'orders', element: <KeeperOrdersPage /> },
      { path: 'orders/:id', element: <KeeperOrderDetailPage /> },
      { path: 'cash-requests', element: <KeeperCashRequestsPage /> },
      { path: 'accounts', element: <KeeperAccountsPage /> },
      { path: 'point-charges', element: <KeeperPointChargesPage /> },
      { path: 'ledger', element: <KeeperLedgerPage /> },
      { path: 'menus', element: <KeeperMenusPage /> },
      { path: 'options', element: <KeeperOptionsPage /> },
      { path: 'promotions', element: <KeeperPromotionsPage /> },
      { path: 'settings', element: <KeeperSettingsPage /> },
      { path: 'audit', element: <KeeperAuditPage /> },
    ],
  },

  {
    path: '/jraum',
    element: <KioskShell />,
    children: [
      { index: true, element: <Navigate to="start" replace /> },
      { path: 'start', element: <JraumStartPage /> },
      { path: 'payment', element: <JraumPaymentPage /> },
      { path: 'pin', element: <JraumPinPage /> },
      { path: 'menu', element: <JraumMenuPage /> },
      { path: 'cart', element: <JraumCartPage /> },
      { path: 'review', element: <JraumReviewPage /> },
      { path: 'processing', element: <JraumProcessingPage /> },
      { path: 'cash-request/:id', element: <JraumCashRequestPage /> },
      { path: 'complete', element: <JraumCompletePage /> },
    ],
  },

  { path: '*', element: page('페이지 없음', '공통') },
];
