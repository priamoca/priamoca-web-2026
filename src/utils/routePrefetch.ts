export const loadServiciosPage = () =>
  import('../pages/ServiciosPage').then((m) => ({ default: m.ServiciosPage }));

export const loadBlogPage = () =>
  import('../pages/BlogPage').then((m) => ({ default: m.BlogPage }));

export const loadPremiosTrayectoriaPage = () =>
  import('../pages/PremiosTrayectoriaPage').then((m) => ({
    default: m.PremiosTrayectoriaPage,
  }));

export const loadContactoPage = () =>
  import('../pages/ContactoPage').then((m) => ({ default: m.ContactoPage }));

export const loadInfoRouterShell = () =>
  import('../components/info/InfoRouterShell').then((m) => ({
    default: m.InfoRouterShell,
  }));

export const loadAiStudioPreviewAccess = () =>
  import('../components/info/AiStudioPreviewAccess').then((m) => ({
    default: m.AiStudioPreviewAccess,
  }));

const prefetchedRoutes = new Set<string>();

export function prefetchRoute(path: string): void {
  const clean = path.split('?')[0].split('#')[0];
  if (prefetchedRoutes.has(clean)) return;
  prefetchedRoutes.add(clean);

  if (clean === '/servicios') {
    void loadServiciosPage();
  } else if (clean === '/blog') {
    void loadBlogPage();
  } else if (clean === '/premios-y-trayectoria') {
    void loadPremiosTrayectoriaPage();
  } else if (clean === '/contacto') {
    void loadContactoPage();
  } else if (clean === '/info' || clean.startsWith('/info/')) {
    void loadInfoRouterShell();
  }
}
