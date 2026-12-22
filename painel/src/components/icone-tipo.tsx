import {
  BriefcaseIcon, CalendarIcon, CircleHelpIcon, FileIcon, MicIcon, TicketIcon, UserIcon, FileTextIcon, FolderIcon, HandshakeIcon, ImageIcon, LayoutTemplateIcon, ListOrderedIcon,
  HashIcon, ImagesIcon, MapPinIcon, MegaphoneIcon, NewspaperIcon, PackageIcon, QuoteIcon, SparklesIcon, TagIcon, TvIcon, VideoIcon, type LucideProps,
} from "lucide-react"

const ICONES = {
  video: VideoIcon,
  tv: TvIcon,
  quote: QuoteIcon,
  "file-text": FileTextIcon,
  file: FileIcon,
  image: ImageIcon,
  package: PackageIcon,
  newspaper: NewspaperIcon,
  layout: LayoutTemplateIcon,
  handshake: HandshakeIcon,
  sparkles: SparklesIcon,
  "list-ordered": ListOrderedIcon,
  tag: TagIcon,
  "circle-help": CircleHelpIcon,
  calendar: CalendarIcon,
  mic: MicIcon,
  ticket: TicketIcon,
  user: UserIcon,
  briefcase: BriefcaseIcon,
  "image-text": ImagesIcon,
  hash: HashIcon,
  "map-pin": MapPinIcon,
  megaphone: MegaphoneIcon,
} as const

/** Ícone do tipo de conteúdo (campo "icone" no tipobox.json). */
export function IconeTipo({ nome, ...props }: { nome?: string } & LucideProps) {
  const I = (nome && ICONES[nome as keyof typeof ICONES]) || FolderIcon
  return <I {...props} />
}
