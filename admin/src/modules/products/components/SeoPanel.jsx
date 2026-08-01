import { Card, Input, Textarea } from '@/components'
import { truncate } from '@/lib/format'
import styles from '../products.module.css'

export default function SeoPanel({ form }) {
  const { register, watch } = form
  const seoTitle = watch('seo.title') || watch('title') || 'Product title'
  const seoDescription = watch('seo.description') || truncate(watch('description') || '', 155)
  const slug = watch('slug') || 'product-slug'

  return (
    <Card title="Search engine listing" subtitle="How this product appears in search results.">
      <div className={styles.formGridWide}>
        <Input
          label="SEO title"
          hint={`${(watch('seo.title') || '').length}/60 characters`}
          maxLength={70}
          {...register('seo.title')}
        />
        <Textarea
          label="Meta description"
          rows={3}
          hint={`${(watch('seo.description') || '').length}/160 characters`}
          maxLength={200}
          {...register('seo.description')}
        />
      </div>
      <div className={styles.seoPreview}>
        <div className={styles.seoUrl}>dayedes.com › product › {slug}</div>
        <div className={styles.seoTitle}>{truncate(seoTitle, 60)}</div>
        <p className={styles.seoDesc}>{truncate(seoDescription || 'No description set.', 160)}</p>
      </div>
    </Card>
  )
}
