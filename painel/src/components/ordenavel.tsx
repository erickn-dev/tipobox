import type { ReactNode } from "react"
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVerticalIcon } from "lucide-react"

/** Lista vertical que se arrasta: o item segue o mouse (ou o dedo) e os outros abrem espaço. */
export function ListaOrdenavel({ ids, onOrdenar, children }: { ids: string[]; onOrdenar: (ids: string[]) => void; children: ReactNode }) {
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function soltar({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id) onOrdenar(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }
  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      modifiers={[({ transform }) => ({ ...transform, x: 0 })]}
      onDragEnd={soltar}
      accessibility={{ screenReaderInstructions: { draggable: "Espaço pega o item, setas movem, espaço solta, Esc cancela." } }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">{children}</div>
      </SortableContext>
    </DndContext>
  )
}

/** Um item da lista. Só a alça arrasta, então os botões e os cliques de dentro continuam funcionando. */
export function ItemOrdenavel({ id, nome, className = "", children }: { id: string; nome: string; className?: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={"flex items-center gap-1 rounded-lg border bg-card pl-1 text-sm " + (isDragging ? "relative z-10 shadow-lg ring-1 ring-ring/40 " : "") + className}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={"Mover " + nome}
        className={"grid h-10 w-7 shrink-0 touch-none place-items-center rounded-md text-muted-foreground hover:text-foreground " + (isDragging ? "cursor-grabbing" : "cursor-grab")}
      >
        <GripVerticalIcon className="size-4" />
      </button>
      {children}
    </div>
  )
}
