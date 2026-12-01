export const SITE_CANONICAL_ORIGIN = 'https://priamoca.com.ve';
export const DEFAULT_OG_IMAGE = 'https://priamoca.com.ve/og-image.png';

export type PublicSeoPath =
  | '/'
  | '/servicios'
  | '/blog'
  | '/premios-y-trayectoria'
  | '/contacto'
  | '/info'
  | '/info/impresion'
  | '/info/experiencias'
  | '/info/imagen-de-marca';

export interface RouteSeoMeta {
  path: PublicSeoPath;
  title: string;
  description: string;
  canonical: string;
}

export const ROUTE_SEO_META: Record<PublicSeoPath, RouteSeoMeta> = {
  '/': {
    path: '/',
    title: 'PRIAMO PUBLICIDAD · Ideas que se ven. Marcas que destacan.',
    description:
      'Agencia de producción publicitaria e impresión en gran formato Roland TrueVIS en Venezuela: fachadas, vallas, stands, avisos corpóreos y rotulación.',
    canonical: 'https://priamoca.com.ve/',
  },
  '/servicios': {
    path: '/servicios',
    title: 'Servicios de Producción Publicitaria | PRIAMO Publicidad',
    description:
      'Impresión en gran formato, fachadas comerciales, avisos corpóreos LED, rotulación vehicular, stands para ferias y merchandising corporativo en Venezuela.',
    canonical: 'https://priamoca.com.ve/servicios',
  },
  '/blog': {
    path: '/blog',
    title: 'Blog Técnico de Producción y Marca | PRIAMO Publicidad',
    description:
      'Artículos y criterios técnicos sobre impresión en gran formato Roland, sustratos para fachadas exteriores, iluminación LED y arquitectura de stands.',
    canonical: 'https://priamoca.com.ve/blog',
  },
  '/premios-y-trayectoria': {
    path: '/premios-y-trayectoria',
    title: 'Premios y Trayectoria desde 2014 | PRIAMO Publicidad',
    description:
      'Más de 12 años de trayectoria en producción publicitaria integral en Venezuela, distinciones de calidad gráfica, hitos y proyectos para marcas líderes.',
    canonical: 'https://priamoca.com.ve/premios-y-trayectoria',
  },
  '/contacto': {
    path: '/contacto',
    title: 'Contacto y Cotizaciones | PRIAMO Publicidad Venezuela',
    description:
      'Solicita tu presupuesto formal para impresión en gran formato, stands, avisos corpóreos o rotulación en Venezuela. Asesoría técnica directa en 24 horas.',
    canonical: 'https://priamoca.com.ve/contacto',
  },
  '/info': {
    path: '/info',
    title: 'Soluciones Publicitarias Integrales | PRIAMO Publicidad',
    description:
      'Conoce las tres verticales de PRIAMO Publicidad en Venezuela: impresión de gran formato, experiencias y stands corporativos, e imagen integral de marca.',
    canonical: 'https://priamoca.com.ve/info',
  },
  '/info/impresion': {
    path: '/info/impresion',
    title: 'Impresión de Gran Formato Roland | PRIAMO Publicidad',
    description:
      'Gigantografías urbanas, lonas mesh, viniles y pendones impresos con tecnología Roland TrueVIS de alta definición y resistencia exterior en Venezuela.',
    canonical: 'https://priamoca.com.ve/info/impresion',
  },
  '/info/experiencias': {
    path: '/info/experiencias',
    title: 'Stands, Eventos y Experiencias de Marca | PRIAMO',
    description:
      'Diseño y construcción de stands feriales, activaciones BTL, escenografías luminosas y sistemas de exhibición corporativa a medida en Venezuela.',
    canonical: 'https://priamoca.com.ve/info/experiencias',
  },
  '/info/imagen-de-marca': {
    path: '/info/imagen-de-marca',
    title: 'Imagen de Marca, Fachadas y Rotulación | PRIAMO',
    description:
      'Revestimiento de fachadas comerciales, avisos corpóreos 3D, señalética corporativa, rotulación de flotas vehiculares y merchandising personalizado.',
    canonical: 'https://priamoca.com.ve/info/imagen-de-marca',
  },
};

export function resolveRouteSeoMeta(pathname: string): RouteSeoMeta {
  const normalized = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (normalized === '/premios') {
    return ROUTE_SEO_META['/premios-y-trayectoria'];
  }
  if (normalized in ROUTE_SEO_META) {
    return ROUTE_SEO_META[normalized as PublicSeoPath];
  }
  return ROUTE_SEO_META['/'];
}
