import { useContentPage } from '@/lib/queries';
import SectionRenderer from '@/components/home/SectionRenderer';
import Spinner from '@/components/ui/Spinner';
import { FALLBACK_HOME_SECTIONS } from '@/lib/fallbackContent';
import { useSeo } from '@/lib/seo';

export default function Home() {
  const { data, isLoading } = useContentPage('home');

  const sections = data?.sections?.length ? data.sections : FALLBACK_HOME_SECTIONS;

  useSeo({
    title: data?.seo?.title || null,
    description:
      data?.seo?.description ||
      'Dayedes — contemporary womenswear cut in small runs from Indian linen, silk and long-staple cotton.',
  });

  if (isLoading) {
    return <Spinner center size="lg" label="Loading the collection" />;
  }

  return <SectionRenderer sections={sections} />;
}
