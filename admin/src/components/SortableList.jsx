import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDownIcon, ChevronUpIcon, DragIcon } from '@/icons'
import styles from './dnd.module.css'

function SortableRow({ id, index, count, disabled, onMove, renderItem, item }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  })
  const style = { transform: CSS.Translate.toString(transform), transition }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`${styles.sortableItem} ${isDragging ? styles.dragging : ''}`}
    >
      {!disabled ? (
        <button
          type="button"
          className={styles.handle}
          aria-label={`Reorder item ${index + 1}`}
          {...attributes}
          {...listeners}
        >
          <DragIcon size={16} />
        </button>
      ) : null}
      <div className={styles.itemBody}>{renderItem(item, index)}</div>
      {!disabled ? (
        <div className={styles.moveButtons}>
          <button
            type="button"
            className={styles.moveButton}
            aria-label={`Move item ${index + 1} up`}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
          >
            <ChevronUpIcon size={10} />
          </button>
          <button
            type="button"
            className={styles.moveButton}
            aria-label={`Move item ${index + 1} down`}
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ChevronDownIcon size={10} />
          </button>
        </div>
      ) : null}
    </li>
  )
}

/**
 * Vertical drag-to-reorder list. Pointer *and* keyboard sensors are enabled and
 * every row also gets explicit move-up / move-down buttons, so reordering never
 * depends on a mouse.
 */
export default function SortableList({
  items = [],
  getId = (item) => item.id,
  onReorder,
  renderItem,
  disabled = false,
  ariaLabel = 'Sortable list',
  className = '',
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = items.map((item, index) => getId(item, index))

  function move(from, to) {
    if (to < 0 || to >= items.length) return
    onReorder?.(arrayMove(items, from, to))
  }

  function onDragEnd(event) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    move(ids.indexOf(active.id), ids.indexOf(over.id))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={`${styles.sortableList} ${className}`} aria-label={ariaLabel}>
          {items.map((item, index) => (
            <SortableRow
              key={ids[index]}
              id={ids[index]}
              item={item}
              index={index}
              count={items.length}
              disabled={disabled}
              onMove={move}
              renderItem={renderItem}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
