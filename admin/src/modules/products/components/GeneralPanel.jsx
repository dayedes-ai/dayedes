import { Card, Input, Select, Textarea } from '@/components'
import { PRODUCT_STATUSES } from '@/lib/constants'
import { slugify } from '@/lib/format'
import styles from '../products.module.css'

export default function GeneralPanel({ form }) {
  const {
    register,
    setValue,
    getValues,
    formState: { errors },
  } = form

  return (
    <Card title="General">
      <div className={styles.formGridWide}>
        <Input
          label="Title"
          required
          placeholder="Silk column dress"
          error={errors.title?.message}
          {...register('title', {
            onBlur: (event) => {
              if (!getValues('slug') && event.target.value) {
                setValue('slug', slugify(event.target.value), { shouldDirty: true })
              }
            },
          })}
        />
        <div className={styles.formGrid}>
          <Input
            label="Slug"
            hint="Storefront URL — /product/<slug>"
            error={errors.slug?.message}
            {...register('slug')}
          />
          <Select label="Status" options={PRODUCT_STATUSES} {...register('status')} />
        </div>
        <Input label="Subtitle" placeholder="Bias-cut, floor length" {...register('subtitle')} />
        <Textarea
          label="Description"
          rows={7}
          placeholder="Editorial copy shown on the product page."
          {...register('description')}
        />
      </div>
    </Card>
  )
}
