export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  icon?: string | null;
  bannerUrl?: string | null;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  isFeatured: boolean;
}

export interface Attr {
  name: string;
  value: string;
}

export interface OptionGroup {
  name: string;
  values: { label: string; color?: string | null; add: number }[];
}

export interface ProductCardData {
  id: number;
  sku: string;
  name: string;
  slug: string;
  price: number;
  oldPrice?: number | null;
  stock: number;
  imageUrl?: string | null;
  summary?: string | null;
  isFeatured: boolean;
  warranty?: string | null;
  categoryId: number;
  categoryIcon?: string | null;
  brand?: string | null;
  /** cart | digital | booking | lead */
  saleMode: string;
  options: OptionGroup[];
  attributes: Attr[];
}

export interface ProductDetail extends ProductCardData {
  images?: string | null;
  promotion?: string | null;
  description?: string | null;
}

export interface ProductList {
  items: ProductCardData[];
  total: number;
  page: number;
  pageSize: number;
  category?: Category | null;
  facets?: {
    priceMax: number;
    brands: { slug: string; name: string; count: number }[];
    attributes: { name: string; values: { value: string; count: number }[] }[];
  } | null;
}

export interface Theme {
  id: number;
  code: string;
  name: string;
  industry: string;
  referenceName?: string | null;
  referenceUrl?: string | null;
  primaryColor: string;
  secondaryColor: string;
  headerBg: string;
  headerText: string;
  topbarBg: string;
  topbarText: string;
  navBg: string;
  navText: string;
  bodyBg: string;
  textColor: string;
  priceColor: string;
  footerBg: string;
  footerText: string;
  fontFamily: string;
  headingFont: string;
  borderRadius: number;
  headerLayout: string;
  heroLayout: string;
  cardStyle: string;
  headingStyle: string;
  categoryStyle: string;
  buttonStyle: string;
  columns: number;
  imageRatio: string;
  containerWidth: number;
  logoUrl?: string | null;
  customCss?: string | null;
  optionsJson?: string | null;
  isActive: boolean;
}

/** Tùy chọn thêm của giao diện, lưu ở Theme.optionsJson. Khóa để trống = theo mặc định của giao diện. */
export interface ThemeOptions {
  logoHeight?: number;
  sticky?: boolean;
  hideTopbar?: boolean;
  topbarText?: string;
  hideHotline?: boolean;
  searchPlaceholder?: string;
  menuSource?: '' | 'categories' | 'menus';
  menuMax?: number;
  ctaLabel?: string;
  ctaLink?: string;
  fontSize?: number;
  headingScale?: number;
  headingWeight?: string;
  sectionGap?: number;
  cardGap?: number;
  mobileCols?: number;
  imageFit?: '' | 'cover' | 'contain';
  cardAlign?: '' | 'center';
  nameLines?: number;
  hideFacts?: boolean;
  hideStock?: boolean;
  hideOff?: boolean;
  linkColor?: string;
  surfaceColor?: string;
  cardColor?: string;
  borderColor?: string;
  saleColor?: string;
  filterSide?: '' | 'right' | 'hide';
  productSide?: '' | 'left' | 'hide';
  articleSide?: '' | 'left' | 'hide';
  hideRelated?: boolean;
  floatSide?: '' | 'left' | 'hide';
}

export interface MenuItem {
  id: number;
  location: string;
  parentId: number | null;
  label: string;
  url: string;
  icon?: string | null;
  sortOrder: number;
  isActive: boolean;
  openNewTab: boolean;
}

export interface Panel {
  id: number;
  themeCode?: string | null;
  pageKey: string;
  position: string;
  type: string;
  title?: string | null;
  configJson: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SiteData {
  settings: Record<string, string | null>;
  theme: Theme;
  preview: boolean;
  demo: boolean;
  hasBuildPc: boolean;
  login?: { google: boolean; zalo: boolean; sms: boolean };
  menus: MenuItem[];
}

export interface ArticleSummary {
  id: number;
  type: string;
  title: string;
  slug: string;
  summary?: string | null;
  thumbnail?: string | null;
  publishedAt: string;
  views: number;
}

export interface Article extends ArticleSummary {
  content?: string | null;
  isPublished: boolean;
}

export interface BuildSlot {
  id: number;
  name: string;
  categoryId: number;
  sortOrder: number;
  required: boolean;
  allowQuantity: boolean;
  matchAttributes?: string | null;
  icon?: string | null;
}

export interface PublicOrder {
  code: string;
  customerName: string;
  phone: string;
  email?: string | null;
  address: string;
  province?: string | null;
  note?: string | null;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  subtotal: number;
  shippingFee: number;
  discount: number;
  voucherCode?: string | null;
  total: number;
  createdAt: string;
  invoiceRequested: boolean;
  invoiceCompany?: string | null;
  invoiceTaxCode?: string | null;
  cdtOrderNumber?: string | null;
  cdtStatusName?: string | null;
  paymentQrImage?: string | null;
  bank?: { bin?: string | null; account?: string | null; name?: string | null } | null;
  items: { sku: string; name: string; imageUrl?: string | null; price: number; quantity: number; lineTotal: number; optionText?: string | null; buildName?: string | null }[];
  histories: { toStatus: string; note?: string | null; at: string }[];
  shipments: { carrier: string; trackingCode?: string | null; status: string; shippedAt?: string | null; deliveredAt?: string | null }[];
}
