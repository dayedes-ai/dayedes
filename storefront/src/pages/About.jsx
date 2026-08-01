import SectionRenderer from '@/components/home/SectionRenderer';
import Spinner from '@/components/ui/Spinner';
import { useContentPage } from '@/lib/queries';
import { FALLBACK_PAGES } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';

export default function About() {
  const { data, isLoading } = useContentPage('about');
  const fallback = FALLBACK_PAGES.about;
  const page = data?.sections?.length ? data : fallback;

  useSeo({
    title: page.seo?.title || page.title || 'Our Story',
    description: page.seo?.description || fallback.seo.description,
  });

  if (isLoading) return <Spinner center size="lg" label="Loading" />;

  return <SectionRenderer sections={page.sections ?? fallback.sections} />;
}
