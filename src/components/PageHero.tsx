import { createContext, useContext, type ReactNode } from 'react';
import { useLang } from '../lib/i18n';
import type { HeroPage, PageHeroSettings } from '../lib/types';

export const HeroContext = createContext<PageHeroSettings[]>([]);

export function useHero(page: HeroPage) {
  return useContext(HeroContext).find((hero) => hero.page === page);
}

const HEIGHTS = { default: '', medium: 'min-h-80', tall: 'min-h-[32rem]' };

export const heroHeightClass = (hero?: PageHeroSettings) => (hero ? HEIGHTS[hero.height] : '');

function embedUrl(url: string): string | null {
  const youtube = url.match(/(?:youtu\.be\/|[?&]v=|youtube\.com\/(?:embed|live|shorts)\/)([\w-]{6,})/);
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}?autoplay=1&mute=1&loop=1&playlist=${youtube[1]}&controls=0&playsinline=1&rel=0`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}?background=1` : null;
}

/** Background image or video with its overlay. Sits behind the header text. */
export function HeroMedia({ hero }: { hero: PageHeroSettings }) {
  const embed = hero.mode === 'video' ? embedUrl(hero.videoUrl) : null;
  const hasMedia = (hero.mode === 'image' && hero.imageUrl) || (hero.mode === 'video' && hero.videoUrl);
  if (!hasMedia) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [container-type:size]" dir="ltr">
      {hero.mode === 'image' ? (
        <img src={hero.imageUrl!} alt="" className="h-full w-full object-cover" style={{ objectPosition: `${hero.focalX}% ${hero.focalY}%` }} />
      ) : embed ? (
        // An iframe cannot use object-fit, so size it to cover the box at 16:9.
        <iframe
          src={embed}
          title=""
          tabIndex={-1}
          allow="autoplay; encrypted-media"
          className="absolute left-1/2 top-1/2 h-[max(100cqh,56.25cqw)] w-[max(100cqw,177.78cqh)] max-w-none -translate-x-1/2 -translate-y-1/2 border-0 motion-reduce:hidden"
        />
      ) : (
        <video src={hero.videoUrl} autoPlay muted loop playsInline className="h-full w-full object-cover motion-reduce:hidden" />
      )}
      <div className="absolute inset-0" style={{ background: hero.overlayColor || '#0c1f2a', opacity: hero.overlayOpacity / 100 }} />
    </div>
  );
}

const TONES = {
  primary: { header: 'from-primary-800 to-primary-950', subtitle: 'text-primary-100' },
  accent: { header: 'from-accent-700 to-accent-900', subtitle: 'text-accent-100' },
};

export function PageHero({
  page,
  title,
  subtitle,
  tone = 'primary',
  settings,
  children,
}: {
  page: HeroPage;
  title: string;
  subtitle: string;
  tone?: keyof typeof TONES;
  /** Overrides the saved settings, used by the admin preview. */
  settings?: PageHeroSettings;
  children?: ReactNode;
}) {
  const { pick } = useLang();
  const saved = useHero(page);
  const hero = settings ?? saved;
  const textStyle = hero?.textColor ? { color: hero.textColor } : undefined;
  const override = (en: string, dv: string, fallback: string) => (en || dv ? pick(en, dv) : fallback);

  return (
    <header
      className={`rounded-3xl bg-gradient-to-br ${TONES[tone].header} p-8 shadow-card sm:p-10 ${
        hero ? `relative isolate flex flex-col justify-end overflow-hidden ${heroHeightClass(hero)}` : ''
      }`}
      style={hero?.background ? { background: hero.background } : undefined}
    >
      {hero && (
        <div className="absolute inset-0 -z-10">
          <HeroMedia hero={hero} />
        </div>
      )}
      <h1 className="font-title text-3xl font-extrabold tracking-tight text-white sm:text-4xl" style={textStyle}>
        {hero ? override(hero.titleEn, hero.titleDv, title) : title}
      </h1>
      <p className={`mt-3 max-w-2xl font-subtitle leading-relaxed ${TONES[tone].subtitle}`} style={textStyle}>
        {hero ? override(hero.descriptionEn, hero.descriptionDv, subtitle) : subtitle}
      </p>
      {children}
    </header>
  );
}
