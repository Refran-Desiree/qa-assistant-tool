import {
  LogIn,
  LayoutDashboard,
  User,
  Settings,
  ShoppingBag,
  Search,
  ShoppingCart,
  Shield,
  FileText,
  Globe,
} from 'lucide-react'
import type { PageCategory } from '../../types/analyzer'

const MAP: Record<PageCategory, React.ReactNode> = {
  authentication: <LogIn className="h-3.5 w-3.5" />,
  dashboard:      <LayoutDashboard className="h-3.5 w-3.5" />,
  profile:        <User className="h-3.5 w-3.5" />,
  settings:       <Settings className="h-3.5 w-3.5" />,
  product:        <ShoppingBag className="h-3.5 w-3.5" />,
  search:         <Search className="h-3.5 w-3.5" />,
  checkout:       <ShoppingCart className="h-3.5 w-3.5" />,
  admin:          <Shield className="h-3.5 w-3.5" />,
  content:        <FileText className="h-3.5 w-3.5" />,
  other:          <Globe className="h-3.5 w-3.5" />,
}

const COLOR: Record<PageCategory, string> = {
  authentication: 'text-brand-600  bg-brand-50',
  dashboard:      'text-teal-600   bg-teal-50',
  profile:        'text-purple-600 bg-purple-50',
  settings:       'text-slate-600  bg-slate-100',
  product:        'text-amber-600  bg-amber-50',
  search:         'text-sky-600    bg-sky-50',
  checkout:       'text-emerald-600 bg-emerald-50',
  admin:          'text-red-600    bg-red-50',
  content:        'text-indigo-600 bg-indigo-50',
  other:          'text-slate-500  bg-slate-100',
}

export const CATEGORY_LABEL: Record<PageCategory, string> = {
  authentication: 'Auth',
  dashboard:      'Dashboard',
  profile:        'Profile',
  settings:       'Settings',
  product:        'Product',
  search:         'Search',
  checkout:       'Checkout',
  admin:          'Admin',
  content:        'Content',
  other:          'Other',
}

interface Props {
  category: PageCategory
}

export function CategoryIcon({ category }: Props) {
  return (
    <span
      className={`inline-flex items-center justify-center w-6 h-6 rounded-md ${COLOR[category]}`}
      title={CATEGORY_LABEL[category]}
    >
      {MAP[category]}
    </span>
  )
}
