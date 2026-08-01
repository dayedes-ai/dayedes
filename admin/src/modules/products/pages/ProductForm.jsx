import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthContext'
import {
  Button,
  ConfirmDialog,
  ErrorState,
  PageHeader,
  Skeleton,
  StatusPill,
  TabPanel,
  Tabs,
} from '@/components'
import { ExternalIcon, TrashIcon } from '@/icons'
import { formatDateTime } from '@/lib/format'
import useUnsavedChanges from '@/lib/useUnsavedChanges'
import { zodResolver } from '@/lib/zodResolver'
import {
  useCategories,
  useCollections,
  useCreateProduct,
  useDeleteProduct,
  useProduct,
  useUpdateProduct,
} from '../api'
import GeneralPanel from '../components/GeneralPanel'
import InventoryPanel from '../components/InventoryPanel'
import MediaPanel from '../components/MediaPanel'
import OrganisationPanel from '../components/OrganisationPanel'
import SeoPanel from '../components/SeoPanel'
import VariantsPanel from '../components/VariantsPanel'
import styles from '../products.module.css'

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
  slug: z
    .string()
    .regex(/^[a-z0-9-]*$/, 'Lowercase letters, numbers and hyphens only')
    .optional()
    .or(z.literal('')),
  status: z.enum(['draft', 'published', 'archived']),
  subtitle: z.string().optional(),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  collectionIds: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  material: z.string().optional(),
  careInstructions: z.string().optional(),
  fitNotes: z.string().optional(),
  sizeGuideKey: z.string().optional(),
  isFeatured: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  seo: z
    .object({ title: z.string().optional(), description: z.string().optional() })
    .optional(),
  images: z.array(z.any()).optional(),
  options: z.array(z.any()).optional(),
  variants: z.array(z.any()).optional(),
})

const EMPTY = {
  title: '',
  slug: '',
  subtitle: '',
  description: '',
  status: 'draft',
  categoryId: '',
  collectionIds: [],
  tags: [],
  material: '',
  careInstructions: '',
  fitNotes: '',
  sizeGuideKey: '',
  isFeatured: false,
  isNewArrival: false,
  seo: { title: '', description: '' },
  images: [],
  options: [],
  variants: [],
}

function toFormValues(product) {
  if (!product) return EMPTY
  return {
    ...EMPTY,
    ...product,
    categoryId: product.category?.id || product.categoryId || '',
    collectionIds: (product.collections || []).map((collection) => collection.id),
    tags: product.tags || [],
    seo: { title: product.seo?.title || '', description: product.seo?.description || '' },
    images: product.images || [],
    options: product.options || [],
    variants: product.variants || [],
  }
}

function toPayload(values) {
  return {
    title: values.title,
    slug: values.slug || undefined,
    subtitle: values.subtitle,
    description: values.description,
    status: values.status,
    categoryId: values.categoryId || null,
    collectionIds: values.collectionIds || [],
    tags: values.tags || [],
    material: values.material,
    careInstructions: values.careInstructions,
    fitNotes: values.fitNotes,
    sizeGuideKey: values.sizeGuideKey,
    isFeatured: !!values.isFeatured,
    isNewArrival: !!values.isNewArrival,
    seo: values.seo,
    images: (values.images || []).map((image, index) => ({
      id: image.id,
      key: image.key,
      url: image.url,
      alt: image.alt || '',
      position: index,
      isPrimary: !!image.isPrimary,
    })),
    options: values.options || [],
    variants: values.variants || [],
  }
}

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'media', label: 'Media' },
  { id: 'variants', label: 'Variants' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'organisation', label: 'Organisation' },
  { id: 'seo', label: 'SEO' },
]

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()
  const { hasPermission } = useAuth()
  const canWrite = hasPermission('products.write')

  const [tab, setTab] = useState('general')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const productQuery = useProduct(isNew ? null : id)
  const { data: categories = [] } = useCategories()
  const { data: collections = [] } = useCollections()
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct(id)
  const deleteProduct = useDeleteProduct()

  const form = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY, mode: 'onBlur' })
  const { handleSubmit, reset, watch, setValue, formState } = form

  useEffect(() => {
    if (productQuery.data) reset(toFormValues(productQuery.data))
  }, [productQuery.data, reset])

  const images = watch('images') || []
  const variants = watch('variants') || []
  const options = watch('options') || []

  const isDirty = formState.isDirty
  const blocker = useUnsavedChanges(canWrite && isDirty)

  const tabsWithCounts = useMemo(
    () =>
      TABS.map((item) => {
        if (item.id === 'media') return { ...item, count: images.length }
        if (item.id === 'variants') return { ...item, count: variants.length }
        return item
      }),
    [images.length, variants.length],
  )

  async function onSubmit(values) {
    const payload = toPayload(values)
    if (isNew) {
      const created = await createProduct.mutateAsync(payload)
      reset(toFormValues(created))
      navigate(`/products/${created.id}`, { replace: true })
    } else {
      const updated = await updateProduct.mutateAsync(payload)
      reset(toFormValues(updated || { ...productQuery.data, ...payload }))
    }
  }

  if (productQuery.isPending && !isNew) {
    return (
      <>
        <Skeleton width={260} height={30} />
        <div style={{ height: 'var(--space-4)' }} />
        <Skeleton height={420} />
      </>
    )
  }

  if (productQuery.error) {
    return <ErrorState error={productQuery.error} onRetry={productQuery.refetch} />
  }

  const product = productQuery.data

  return (
    <form onSubmit={handleSubmit(onSubmit, () => toast.error('Fix the highlighted fields'))} noValidate>
      <PageHeader
        eyebrow="Catalog"
        title={isNew ? 'New product' : product?.title || 'Product'}
        description={
          product?.updatedAt ? `Last updated ${formatDateTime(product.updatedAt)}` : 'Create a catalogue entry.'
        }
        actions={
          <>
            {product?.status ? <StatusPill status={product.status} /> : null}
            {product?.slug ? (
              <Button onClick={() => window.open(`/product/${product.slug}`, '_blank', 'noopener')}>
                <ExternalIcon size={14} />
                View
              </Button>
            ) : null}
            {!isNew && canWrite ? (
              <Button variant="danger-ghost" onClick={() => setConfirmDelete(true)}>
                <TrashIcon size={14} />
                Delete
              </Button>
            ) : null}
          </>
        }
      />

      <Tabs tabs={tabsWithCounts} value={tab} onChange={setTab} />

      <div className={styles.editorGrid}>
        <TabPanel id="general" value={tab}>
          <GeneralPanel form={form} />
        </TabPanel>
        <TabPanel id="media" value={tab}>
          <MediaPanel
            images={images}
            productId={isNew ? null : id}
            onChange={(next) => setValue('images', next, { shouldDirty: true })}
          />
        </TabPanel>
        <TabPanel id="variants" value={tab}>
          <VariantsPanel
            options={options}
            variants={variants}
            skuPrefix="DYD"
            onChange={({ options: nextOptions, variants: nextVariants }) => {
              setValue('options', nextOptions, { shouldDirty: true })
              setValue('variants', nextVariants, { shouldDirty: true })
            }}
          />
        </TabPanel>
        <TabPanel id="inventory" value={tab}>
          <InventoryPanel
            variants={variants}
            onChange={(next) => setValue('variants', next, { shouldDirty: true })}
          />
        </TabPanel>
        <TabPanel id="organisation" value={tab}>
          <OrganisationPanel form={form} categories={categories} collections={collections} />
        </TabPanel>
        <TabPanel id="seo" value={tab}>
          <SeoPanel form={form} />
        </TabPanel>
      </div>

      {canWrite ? (
        <div className={styles.stickyBar}>
          {isDirty ? <span className={styles.dirtyNote}>Unsaved changes</span> : null}
          <span className={styles.spacer} />
          <Button variant="ghost" onClick={() => navigate('/products')}>
            Back to products
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={createProduct.isPending || updateProduct.isPending}
          >
            {isNew ? 'Create product' : 'Save changes'}
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this product?"
        description="It is removed from the catalogue and the storefront immediately."
        confirmLabel="Delete product"
        loading={deleteProduct.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteProduct.mutateAsync(id)
          setConfirmDelete(false)
          navigate('/products', { replace: true })
        }}
      />

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Discard unsaved changes?"
        description="You have edits that have not been saved. Leaving loses them."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </form>
  )
}
