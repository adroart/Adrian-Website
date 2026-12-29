
import React, { useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation, useParams, useSearchParams, Link } from 'react-router-dom';

const KeystaticRoute = lazy(() => import('./components/KeystaticRoute'));
const Home = lazy(() => import('./components/Home'));
const Hero = lazy(() => import('./components/Hero'));
const Creations = lazy(() => import('./components/Creations'));
const Writings = lazy(() => import('./components/Writings'));
const WritingArticle = lazy(() => import('./components/Writings').then(m => ({ default: m.WritingArticle })));
const About = lazy(() => import('./components/About'));
const Inquire = lazy(() => import('./components/Inquire'));
const Store = lazy(() => import('./components/Store'));
const PiecePage = lazy(() => import('./components/PiecePage'));
const MultidimensionalArt = lazy(() => import('./components/MultidimensionalArt'));
const SubcategoryPage = lazy(() => import('./components/SubcategoryPage'));
const IlluminatedWorks = lazy(() => import('./components/IlluminatedWorks'));
const OracleGateway = lazy(() => import('./components/OracleGateway'));
const Welcome = lazy(() => import('./components/Welcome'));
const NotFound = lazy(() => import('./components/NotFound'));
const WorksPage = lazy(() => import('./components/WorksPage'));
const CollectorShell = lazy(() => import('./components/collector/CollectorShell'));
const QRIndex = lazy(() => import('./components/QRIndex'));
const OrderConfirmed = lazy(() => import('./components/OrderConfirmed'));
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'));
const Terms = lazy(() => import('./components/Terms'));
const AdminFileUpload = lazy(() => import('./components/AdminFileUpload'));
const AdminLogin = lazy(() => import('./components/AdminLogin'));
const AdminShell = lazy(() => import('./components/admin/AdminShell'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const AdminInvoices = lazy(() => import('./components/AdminInvoices'));
const AdminPoetry = lazy(() => import('./components/AdminPoetry'));
const StudioArea = lazy(() => import('./components/admin/StudioArea'));
const AdminBookEditor = lazy(() => import('./components/AdminBookEditor'));
const AdminViewings = lazy(() => import('./components/AdminViewings'));
const AdminPieces = lazy(() => import('./components/AdminPieces'));
const ArtworkList = lazy(() => import('./components/admin/ArtworkList'));
const ArtworkWorkspace = lazy(() => import('./components/admin/ArtworkWorkspace'));
const AdminMaintenance = lazy(() => import('./components/AdminMaintenance'));
const AdminPlateWizard = lazy(() => import('./components/AdminPlateWizard'));
const RegisterCeremony = lazy(() => import('./components/registry/RegisterCeremony'));
const AddToPiece = lazy(() => import('./components/registry/AddToPiece'));
const Succession = lazy(() => import('./components/admin/Succession'));
const ScreenDevelopment = lazy(() => import('./components/admin/ScreenDevelopment'));
const ArtworkInvitations = lazy(() => import('./components/admin/ArtworkInvitations'));
const CaretakerDoorAdmin = lazy(() => import('./components/admin/CaretakerDoor'));
const NewWorkAdmin = lazy(() => import('./components/admin/NewWork'));
const PieceStoryAdmin = lazy(() => import('./components/admin/PieceStory'));
const StockCountAdmin = lazy(() => import('./components/admin/StockCount'));
const InquiriesAdmin = lazy(() => import('./components/admin/Inquiries'));
const WordsPeopleLeft = lazy(() => import('./components/admin/WordsPeopleLeft'));
const CollectorSales = lazy(() => import('./components/admin/CollectorSales'));
const PaidInvoiceReview = lazy(() => import('./components/admin/PaidInvoiceReview'));
const PeopleAndPieces = lazy(() => import('./components/admin/PeopleAndPieces'));
const AtlasPendingSales = lazy(() => import('./components/admin/AtlasPendingSales'));
const CertificateEditor = lazy(() => import('./components/admin/CertificateEditor'));
const PricingCalculator = lazy(() => import('./components/PricingCalculator'));
const Rehearsal = lazy(() => import('./components/admin/Rehearsal'));
const PublicInvoice = lazy(() => import('./components/PublicInvoice'));
const Viewing = lazy(() => import('./components/viewing/Viewing'));
const AccountDashboard = lazy(() => import('./components/AccountDashboard'));
const OrdersList = lazy(() => import('./components/account/OrdersList'));
const CollectionsManager = lazy(() => import('./components/account/CollectionsManager'));
const ContributorAccess = lazy(() => import('./components/account/ContributorAccess'));
const ResetPassword = lazy(() => import('./components/account/ResetPassword'));
const Footer = lazy(() => import('./components/Footer'));
const GenerativeBackground = lazy(() => import('./components/GenerativeBackground'));
const Poetry = lazy(() => import('./components/Poetry'));
const PoetryTrack = lazy(() => import('./components/PoetryTrack'));
const CollectorFieldPage = lazy(() => import('./components/collector/legacy/CollectorFieldPage'));
const AtlasPage = lazy(() => import('./components/AtlasPage'));
// Version 2 (LAUNCH_FLAGS.artExperience, todo/plans/rebuild/framework/structure.md)
const V2Layout = lazy(() => import('./components/v2/foundation/V2Layout'));
const OpeningV2 = lazy(() => import('./components/v2/opening/OpeningPage'));
const CollectionV2 = lazy(() => import('./components/v2/collection/CollectionPage'));
const PieceV2 = lazy(() => import('./components/v2/piece/PiecePage'));
const RoomV2 = lazy(() => import('./components/v2/room/RoomPage'));
const SpacesV2 = lazy(() => import('./components/v2/spaces/SpacesPage'));
const BuiltSpacesV2 = lazy(() => import('./components/v2/hall/BuiltSpaces'));
const MakingV2 = lazy(() => import('./components/v2/making/MakingPage'));
const MakingEntryV2 = lazy(() => import('./components/v2/making/MakingEntry'));
const PieceMakingV2 = lazy(() => import('./components/v2/making/PieceMakingPage'));
const PieceGardenV2 = lazy(() => import('./components/v2/caretaker/CaretakerHouse').then((m) => ({ default: m.CaretakerGarden })));
const PieceBeginV2 = lazy(() => import('./components/v2/caretaker/CaretakerHouse').then((m) => ({ default: m.CaretakerBegin })));
const AtlasV2 = lazy(() => import('./components/v2/atlas/AtlasPage'));
const WallV2 = lazy(() => import('./components/v2/wall/WallPage'));
const YourWordsV2 = lazy(() => import('./components/v2/words/YourWordsPage'));
const DoorsV2 = lazy(() => import('./components/v2/commission/DoorsPage'));
const SpacesDoorV2 = lazy(() => import('./components/v2/commission/SpacesDoor'));
const PersonalDoorV2 = lazy(() => import('./components/v2/commission/PersonalDoor'));
const PurchaseRequestV2 = lazy(() => import('./components/v2/commission/PurchaseRequest'));
const AboutV2 = lazy(() => import('./components/v2/about/AboutPage'));
const StudioV2 = lazy(() => import('./components/v2/studio/StudioPage'));
const WritingsV2 = lazy(() => import('./components/v2/writings/WritingsPage'));
const GlobeFootV2 = lazy(() => import('./components/v2/foundation/GlobeFoot'));
const HeldTrayV2 = lazy(() => import('./components/v2/foundation/HeldTray'));
const KeepAnswerPage = lazy(() => import('./components/collector/keepIt/KeepAnswerPage'));
const DoorV2 = lazy(() => import('./components/collector/door/DoorPage'));

import { useSeoMeta } from './useSeoMeta';
import { LAUNCH_FLAGS } from './launchFlags';
import { CartProvider } from './CartContext';
import { DarkModeProvider, useDarkMode } from './DarkModeContext';
import { PlayerProvider } from './PlayerContext';
import { AccountProvider } from './lib/account/AccountProvider';
import { CollectionsProvider } from './lib/collections/context';
import Navigation from './components/Navigation';
import CartDrawer from './components/CartDrawer';
import MiniPlayer from './components/MiniPlayer';
import { FULL_ARCHIVE } from './data/mockData';
import { inquiryStateFromSearch, type InquiryRouterState } from './utils/inquiryLink';
import { isPreview } from './components/v2/foundation/isPreview';
import { isV2Path, wearsV2Bar } from './components/v2/foundation/v2Paths';
import { V2Bar } from './components/v2/foundation/V2Layout';

/** Version 2 is on for this build or host. Every v2 route and swap reads this one flag. */
const V2 = LAUNCH_FLAGS.artExperience;
/** Version 2 has one Atlas (canon R4, H13), also once keepers can register (livingLegacy). The collector field
 *  page answers /atlas only on the older site. */
const V2_ATLAS = V2;
/** The keeper's screens with a pretend piece, for Adrian to walk (R13): on the version 2 preview, never on the public site. */
const COLLECTOR_WALK = import.meta.env.DEV || isPreview();

const AppInner: React.FC = () => {
  const location = useLocation();

  return location.pathname.startsWith('/keystatic')
    ? <KeystaticShell />
    : <SiteShell />;
};

const KeystaticShell: React.FC = () => (
  <div className="flex min-h-screen flex-col bg-surface-page">
    <div className="z-50 flex flex-shrink-0 items-center border-b border-wood-200 bg-paper-50 px-6 py-3">
      <Link
        to="/admin/publishing"
        className="font-label text-label font-semibold uppercase tracking-[0.2em] text-bronze-600 transition-colors hover:text-bronze-800"
      >
        Back to Publishing
      </Link>
    </div>
    <div className="flex-1">
      <Suspense fallback={<div className="min-h-[calc(100vh-3.25rem)] bg-paper-50" />}>
        <KeystaticRoute />
      </Suspense>
    </div>
  </div>
);

const SiteShell: React.FC = () => {
  const location = useLocation();
  const { isDarkMode } = useDarkMode();

  useEffect(() => {
    document.querySelectorAll('style[data-emotion]').forEach(el => el.remove());
    document.body.style.overflow = '';
  }, [location.pathname]);

  useSeoMeta(location.pathname);

  // #2 Global scroll-to-top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); // a new page opens at its top; it never slides up from where the last one was
  }, [location.pathname]);

  const isHome = location.pathname === '/';
  const isWelcome = location.pathname === '/welcome';
  const isAdmin = location.pathname.startsWith('/admin');
  const isInvoice = location.pathname.startsWith('/invoice/');
  const isViewing = location.pathname.startsWith('/viewing/');
  // The collector journey is its own dark room: no site nav, no footer, no
  // generative background. It is drawn for a phone and reviewed at 390 wide.
  // On the version 2 preview it is open too, as Adrian's step-through flow to build
  // on (canon/rulings.md R13): look and navigation only there, because the
  // shell wires itself to the api only in development builds (DEV_SHELL).
  const isCollector = COLLECTOR_WALK && location.pathname.startsWith('/collector');
  // Version 2 rooms draw their own bar and globe foot (components/v2/foundation).
  const isV2 = isV2Path(location.pathname, { enabled: V2, atlas: V2_ATLAS });
  // Older public pages on a version 2 host wear the version 2 bar and end at
  // the globe, so there is one menu everywhere (canon/journeys.md, gap J1).
  const wearsBar = wearsV2Bar(location.pathname, { enabled: V2, atlas: V2_ATLAS });
  // The account, a piece's own record and the code index are the keeper's house: on
  // version 2 they have no menu, only one way back (canon R7, journeys.md decision 3).
  const isAccount = location.pathname === '/account' || location.pathname.startsWith('/account/');
  const isHouse = V2 && (isAccount || location.pathname.startsWith('/works/') || location.pathname === '/qr');
  // These rooms draw their own look and take only version 2's two faces (canon D20).
  const takesFaces = isHouse || (V2 && (isViewing || isWelcome));
  const isChromeless = isInvoice || isViewing || isCollector || isV2 || wearsBar || isHouse;
  // Theme follows the user's dark-mode preference so the nav explicitly matches.
  // Home keeps DARK regardless because the hero is always dark (dark-preserve).
  // GenerativeBackground reads isDarkMode separately for canvas colors.
  const theme = (isHome || isDarkMode) ? 'DARK' : 'LIGHT';

  return (
    <Suspense fallback={<div className="min-h-screen bg-wood-900" />}>
    <div className="min-h-screen bg-surface-page text-ink selection:bg-bronze-200 transition-colors duration-500">
      {!isAdmin && !isChromeless && <GenerativeBackground pathname={location.pathname} theme={theme} />}
      {!isWelcome && !isAdmin && !isChromeless && <Navigation theme={theme} />}

      {wearsBar && <div className="v2 contents" data-v2-shell="worn"><V2Bar /></div>}

      {isHouse && (
        <p className="v2 px-5 md:px-8 pt-6 v2-data text-v2-ink-muted flex justify-between gap-6" data-account-way-back>
          <Link to="/" className="underline underline-offset-4 hover:text-v2-ink">Into the artist’s website</Link>
          {!isAccount && <Link to="/account" className="underline underline-offset-4 hover:text-v2-ink">Your account</Link>}
        </p>
      )}

      {/* Site review 23 Dec: the older pages that wear the version 2 bar take its headings and buttons too (data-v2-worn in master.css). */}
      <main id="main-content" data-v2-worn={wearsBar || undefined} data-v2-house={takesFaces || undefined}>
        <div key={location.pathname} className="route-fade-in">
          <Routes>
            {V2 ? (
              <Route element={<V2Layout />}>
                <Route path="/" element={<OpeningV2 />} />
                <Route path="/creations" element={<CollectionV2 />} />
                <Route path="/room/:id" element={<RoomV2 />} />
                {/* Spaces: rooms and outdoor places at true size (R12, R14). No walk-through halls; old hall links return here. */}
                <Route path="/gallery" element={<SpacesV2 />} />
                {/* Static before :hall. Returns to /gallery until a built space is documented. */}
                <Route path="/gallery/built" element={<BuiltSpacesV2 />} />
                <Route path="/gallery/:hall" element={<Navigate to="/gallery" replace />} />
                <Route path="/making" element={<MakingV2 />} />
                <Route path="/making/:entry" element={<MakingEntryV2 />} />
                <Route path="/commission" element={<DoorsV2 />} />
                <Route path="/commission/spaces" element={<SpacesDoorV2 />} />
                <Route path="/commission/personal" element={<PersonalDoorV2 />} />
                <Route path="/about" element={<AboutV2 />} />
                {/* Studio, a page of its own with an address for each part (Adrian, 23 December 15:36). */}
                <Route path="/studio" element={<StudioV2 />} />
                {V2_ATLAS && <Route path="/atlas" element={<AtlasV2 />} />}
                {/* A piece's own wall: what a QR beside a public piece opens (Adrian, 16 December). */}
                <Route path="/wall/:id" element={<WallV2 />} />
                {/* Everything one person wrote, and writing on (Adrian, 24 December; canon/rulings.md G78). */}
                <Route path="/words" element={<YourWordsV2 />} />
              </Route>
            ) : (
              <Route path="/" element={<><Hero /><Home /></>} />
            )}
            {/* The door is the collector house, a phone-shaped walk with no bar
                or foot of its own (Adrian, 16 December). */}
            {V2 && <Route path="/door" element={<DoorV2 />} />}
            <Route path="/collection" element={V2 ? <CollectionRedirect /> : <Navigate to="/creations" replace />} />

            {/* Creations — static routes must come before /:id catch-all */}
            {!V2 && <Route path="/creations" element={<Creations />} />}
            <Route path="/creations/illuminated-works" element={<IlluminatedWorks />} />
            {/* Oracle hub — a directory page that points outward to the
                oracle decks Adrian has made (Universal Language lives at
                mandalacodes.com). The deep oracle reading itself no longer
                lives on this site. */}
            <Route path="/oracle" element={<OracleGateway />} />
            {/* The Universal Language oracle deck moved to mandalacodes.com.
                Old deep links redirect there with the same card number so any
                printed QR codes and backlinks keep working. */}
            <Route path="/oracle/universal-language/:number" element={<UniversalLanguageCardExternalRedirect />} />
            <Route path="/oracle/universal-language" element={<UniversalLanguageIndexExternalRedirect />} />
            <Route path="/oracle/the-systems" element={<UniversalLanguageIndexExternalRedirect />} />
            <Route path="/oracle/profile" element={<MandalaProfileExternalRedirect />} />
            <Route path="/universal-language/:number" element={<UniversalLanguageCardExternalRedirect />} />
            <Route path="/universal-language" element={<UniversalLanguageIndexExternalRedirect />} />
            <Route path="/creations/oracle-cards/universal-language/:number" element={<UniversalLanguageCardExternalRedirect />} />
            <Route path="/creations/oracle-cards/universal-language" element={<UniversalLanguageIndexExternalRedirect />} />
            <Route path="/creations/oracle-cards" element={<UniversalLanguageIndexExternalRedirect />} />
            <Route path="/creations/multidimensional-art" element={<MultidimensionalArt />} />
            <Route path="/creations/multidimensional-art/:subcategory" element={<SubcategoryPage />} />
            {V2 ? (
              <Route element={<V2Layout />}>
                <Route path="/creations/:id" element={<PieceV2 />} />
                {/* How this piece is made: its own page, opened from the left of the piece (P25). */}
                <Route path="/creations/:id/making" element={<PieceMakingV2 />} />
                {/* Adrian's own garden and registering journey, in the new site (G50, G51, G52). */}
                <Route path="/creations/:id/garden" element={<PieceGardenV2 />} />
                <Route path="/creations/:id/begin" element={<PieceBeginV2 />} />
              </Route>
            ) : (
              <Route path="/creations/:id" element={<PiecePage />} />
            )}

            <Route path="/writings" element={V2 ? <WritingsV2 /> : <Writings />} />
            <Route path="/writings/:slug" element={<WritingArticle />} />
            <Route path="/poetry" element={<Poetry />} />
            <Route path="/poetry/:slug" element={<PoetryTrack />} />
            {!V2 && <Route path="/about" element={<About />} />}
            <Route path="/inquire" element={V2 ? <InquireV2 /> : <Inquire />} />
            <Route path="/shop" element={LAUNCH_FLAGS.shopEnabled ? <Store /> : <Navigate to={LAUNCH_FLAGS.artExperience ? '/commission' : '/inquire'} replace />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<AdminShell />}>
              <Route index element={<AdminDashboard />} />
              <Route path="sales" element={<StudioArea area="sales" />} />
              <Route path="publishing" element={<StudioArea area="publishing" />} />
              <Route path="tools" element={<StudioArea area="tools" />} />
              <Route path="files" element={<AdminFileUpload />} />
              <Route path="poetry" element={<AdminPoetry />} />
              <Route path="book" element={<AdminBookEditor />} />
              <Route path="invoices" element={<AdminInvoices />} />
              <Route path="viewings" element={<AdminViewings />} />
              {/* Private registry staging remains reachable to authenticated
                  admins while the public Living Legacy surface is disabled. */}
              <Route path="pieces" element={<AdminPieces />} />
              {/* Static routes before the :artworkId catch-all — order matters. */}
              <Route path="artworks" element={<ArtworkList />} />
              <Route path="artworks/:artworkId" element={<ArtworkWorkspace />} />
              <Route path="artworks/:artworkId/add" element={<AddToPiece />} />
              <Route path="register" element={<RegisterCeremony />} />
              <Route path="succession" element={<Succession />} />
              <Route path="people" element={<PeopleAndPieces />} />
              <Route path="screens" element={<ScreenDevelopment />} />
              {/* The old registration form's address. Verified-sale deep links
                  carry ?artworkId=&artistArtworkRecordId=, so the query string
                  travels with the redirect. */}
              <Route path="registrations" element={<RegistrationsRedirect />} />
              <Route path="invitations" element={<ArtworkInvitations />} />
              <Route path="door" element={<CaretakerDoorAdmin />} />
              <Route path="new-work" element={<NewWorkAdmin />} />
              <Route path="piece-story" element={<PieceStoryAdmin />} />
              <Route path="stock" element={<StockCountAdmin />} />
              <Route path="inquiries" element={<InquiriesAdmin />} />
              <Route path="words" element={<WordsPeopleLeft />} />
              <Route path="collector-sales" element={<CollectorSales />} />
              <Route path="collector-sales/invoices/:invoiceId" element={<PaidInvoiceReview />} />
              <Route path="atlas-sales" element={<AtlasPendingSales />} />
              <Route path="certificates" element={<CertificateEditor artworks={FULL_ARCHIVE.map(({ id: artworkId, title }) => ({ id: artworkId, title }))} />} />
              <Route path="maintenance" element={<AdminMaintenance />} />
              <Route path="pieces/wizard" element={<AdminPlateWizard />} />
              <Route path="pricing" element={<PricingCalculator />} />
              <Route path="rehearsal" element={<Rehearsal />} />
            </Route>
            <Route path="/invoice/:token" element={<PublicInvoice />} />
            <Route path="/works/:id" element={<WorksPage />} />
            {/* A link sent to a keeper's backup email, and the way back in with it. */}
            <Route path="/keep" element={LAUNCH_FLAGS.livingLegacy && LAUNCH_FLAGS.pieceIsKey ? <KeepAnswerPage /> : <NotFound />} />
            {/* The collector journey, as a look-and-navigation shell. Nothing
                is wired to the registry: this is where the design is reviewed
                before it is folded into /works/:code. */}
            <Route path="/collector" element={COLLECTOR_WALK ? <CollectorShell /> : <NotFound />} />
            <Route path="/qr" element={<QRIndex />} />
            <Route path="/viewing/:token" element={<Viewing />} />
            {!V2_ATLAS && <Route path="/atlas" element={LAUNCH_FLAGS.livingLegacy ? <CollectorFieldPage /> : <AtlasPage />} />}
            {/* Sub-paths keep the old external bounce: there is no local page
                for a deep link here, only for the bare /atlas root above. */}
            <Route path="/atlas/*" element={LAUNCH_FLAGS.livingLegacy ? <CollectorFieldPage /> : <AtlasExternalRedirect />} />
            <Route path="/order-confirmed" element={<OrderConfirmed />} />
            <Route path="/account" element={<AccountDashboard />} />
            <Route path="/account/orders" element={<OrdersList />} />
            <Route path="/account/collections" element={<CollectionsManager />} />
            <Route
              path="/account/contributor-access"
              element={LAUNCH_FLAGS.livingLegacy ? <ContributorAccess /> : <Navigate to="/account" replace />}
            />
            <Route path="/account/reset-password" element={<ResetPassword />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>

      {!isWelcome && !isAdmin && !isChromeless && <Footer />}
      {wearsBar && <div className="v2" data-v2-worn-foot><GlobeFootV2 /><HeldTrayV2 /></div>}
      {!isAdmin && (LAUNCH_FLAGS.shopEnabled || !V2) && <CartDrawer />}
      {!isAdmin && <MiniPlayer />}
    </div>
    </Suspense>
  );
};

const App: React.FC = () => (
  <AccountProvider>
    <DarkModeProvider>
      <CartProvider>
        <PlayerProvider>
          <CollectionsProvider>
            <AppInner />
          </CollectionsProvider>
        </PlayerProvider>
      </CartProvider>
    </DarkModeProvider>
  </AccountProvider>
);

/** Version 2 has one commission conversation, at /commission (canon R9, R22; journeys.md J12). The older form
 *  stays for asking about one piece, whose choices travel in the address or in the link itself. */
const InquireV2: React.FC = () => {
  const location = useLocation();
  const state = location.state as { piece?: unknown; mode?: unknown } | null;
  const aboutAPiece = new URLSearchParams(location.search).has('piece') || !!state?.piece || !!state?.mode;
  // Asking to buy opens on the piece itself, beside the same panel as a commission (J27).
  const ask = (location.state as InquiryRouterState | null)?.mode ? (location.state as InquiryRouterState) : inquiryStateFromSearch(location.search);
  const art = ask?.mode === 'purchase' ? FULL_ARCHIVE.find((a) => a.id === ask.pieceId && a.coverImage) : undefined;
  if (ask && art) return <div className="v2"><PurchaseRequestV2 key={location.search} art={art} ask={ask} /></div>;
  return aboutAPiece ? <Inquire /> : <Navigate to="/commission" replace />;
};

/** Version 2: the PR 180 /collection page is dropped. Its address keeps its
 *  filters and lands on See all, e.g. /collection?available=1. */
const CollectionRedirect: React.FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  if ([...params.keys()].length > 0 && !params.has('view')) params.set('view', 'all');
  const search = params.toString();
  return <Navigate to={`/creations${search ? `?${search}` : ''}`} replace />;
};

/** The old registration form lived at /admin/registrations. The ceremony at
 *  /admin/register replaces it; the query string travels so verified-sale
 *  deep links keep working. */
const RegistrationsRedirect: React.FC = () => {
  const location = useLocation();
  return <Navigate to={`/admin/register${location.search}`} state={location.state} replace />;
};

/** The atlas record and globe live on mandalacodes.com; /atlas itself is now
 *  a quiet local page (AtlasPage) instead of bouncing there. This redirect
 *  still handles the /atlas/* sub-paths, which have no local page of their
 *  own to land on. */
const AtlasExternalRedirect: React.FC = () => {
  useEffect(() => {
    window.location.replace('https://mandalacodes.com/atlas');
  }, []);
  return null;
};

/** The Universal Language oracle deck moved to mandalacodes.com. Old card
 *  deep-links carry their card number across so printed QR codes and any
 *  indexed pages land on the matching card on the new home. */
const UniversalLanguageCardExternalRedirect: React.FC = () => {
  const { number } = useParams<{ number: string }>();
  useEffect(() => {
    const n = number && /^\d+$/.test(number) ? number : '';
    const target = n
      ? `https://mandalacodes.com/oracle/universal-language/${n}`
      : 'https://mandalacodes.com/oracle/universal-language';
    window.location.replace(target);
  }, [number]);
  return null;
};

/** Old non-card oracle URLs (the index, the systems history,
 *  the legacy back-compat routes) all redirect to the deck's index page on
 *  mandalacodes.com. */
const UniversalLanguageIndexExternalRedirect: React.FC = () => {
  useEffect(() => {
    window.location.replace('https://mandalacodes.com/oracle/universal-language');
  }, []);
  return null;
};

const MandalaProfileExternalRedirect: React.FC = () => {
  useEffect(() => {
    window.location.replace('https://mandalacodes.com/profile');
  }, []);
  return null;
};

export default App;
