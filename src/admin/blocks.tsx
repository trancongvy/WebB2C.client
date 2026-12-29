import { useMemo } from 'react';
import { PANEL_TYPES, type BlockStyle } from '../panels';
import { childrenOf, useSite } from '../site';
import type { Category, MenuItem, Panel } from '../types';
import { parseJson } from '../utils';
import { RecordForm, type Field } from './crud';

type Cfg = Record<string, unknown>;
const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

// ---------------------------------------------------------------- Mô tả ô nhập của từng loại khối
const LINK: Field = { key: 'link', label: 'Liên kết khi bấm', type: 'link' };
const COLS: Field = { key: 'columns', label: 'Số cột', type: 'number' };
const LIMIT: Field = { key: 'limit', label: 'Số mục hiện', type: 'number' };
const DISPLAY = { grid: 'Lưới', row: 'Một hàng, kéo ngang' };
const SOURCE = opts({ '': 'Tất cả sản phẩm', featured: 'Sản phẩm nổi bật', discount: 'Đang giảm giá' });
const SORT = opts({ '': 'Mặc định', featured: 'Nổi bật trước', new: 'Mới nhất', discount: 'Giảm nhiều nhất', 'price-asc': 'Giá tăng dần', 'price-desc': 'Giá giảm dần', view: 'Xem nhiều' });
const BANNER: Field[] = [
  { key: 'title', label: 'Tiêu đề' },
  { key: 'subtitle', label: 'Mô tả' },
  { key: 'image', label: 'Ảnh', type: 'image', wide: true },
  { key: 'overlay', label: 'Hiện chữ đè lên ảnh', type: 'checkbox', help: 'Bỏ chọn: chỉ hiện ảnh.' },
  LINK,
  { key: 'button', label: 'Chữ trên nút' },
  { key: 'textColor', label: 'Màu chữ', type: 'color' },
  { key: 'emoji', label: 'Hình (emoji) khi không có ảnh' },
  { key: 'bg', label: 'Màu nền khi không có ảnh', type: 'color' },
];
const newBanner = { title: 'Tiêu đề', subtitle: '', image: '', overlay: false, link: '/', button: '', emoji: '', bg: '' };
const items = (label: string, item: Field[], blank: Cfg, key = 'items'): Field => ({ key, label, type: 'list', item, blank });

function fieldsOf(type: string, categories: Category[], menus: MenuItem[]): Field[] {
  const category: Field = {
    key: '_category',
    label: 'Danh mục',
    type: 'select',
    options: [
      { value: '', label: 'Mọi danh mục' },
      ...childrenOf(categories, null).map((c, i) => ({ value: `#${i}`, label: `Danh mục gốc thứ ${i + 1} (hiện là ${c.name})` })),
      ...categories.map((c) => ({ value: c.slug, label: c.parentId ? `　${c.name}` : c.name })),
    ],
  };
  switch (type) {
    case 'hero':
      return [
        { key: 'layout', label: 'Bố cục', type: 'select', options: opts({ '': 'Theo giao diện', menu: 'Danh mục dọc + banner', side: 'Banner + banner phụ', full: 'Tràn màn hình', split: 'Chia đôi chữ và hình', search: 'Ô tìm kiếm lớn', editorial: 'Tạp chí, chữ lớn' }) },
        { key: 'height', label: 'Chiều cao tối thiểu (px)', type: 'number' },
        { key: 'seconds', label: 'Đổi banner sau (giây)', type: 'number' },
        { key: 'placeholder', label: 'Chữ gợi ý (bố cục Ô tìm kiếm)' },
        items('Banner chính', BANNER, newBanner, 'slides'),
        items('Banner phụ (hiện 2 cái đầu)', BANNER, newBanner, 'sideBanners'),
      ];
    case 'banners':
      return [COLS, items('Banner', BANNER, newBanner)];
    case 'usp':
      return [items('Cam kết', [{ key: 'icon', label: 'Biểu tượng' }, { key: 'text', label: 'Nội dung' }], { icon: '✅', text: 'Nội dung' })];
    case 'categoryChips':
      return [
        { key: 'shape', label: 'Kiểu ô', type: 'select', options: opts({ '': 'Theo giao diện', circle: 'Tròn', tile: 'Ô vuông', photo: 'Ảnh lớn', chip: 'Nhãn ngang' }) },
        { key: 'source', label: 'Lấy từ', type: 'select', options: opts({ all: 'Mọi danh mục gốc', featured: 'Danh mục nổi bật' }) },
        items('Hoặc tự khai từng ô (có mục nào thì dùng các mục này)', [{ key: 'label', label: 'Nhãn' }, { key: 'icon', label: 'Biểu tượng' }, LINK], { label: 'Mục mới', icon: '📦', link: '/' }),
      ];
    case 'categoryMosaic':
      return [LIMIT];
    case 'flashsale':
      return [{ key: 'endAt', label: 'Kết thúc lúc', type: 'datetime' }, { key: 'source', label: 'Lấy sản phẩm', type: 'select', options: SOURCE }, category, LIMIT, { key: 'display', label: 'Cách xếp', type: 'select', options: opts({ row: DISPLAY.row, grid: DISPLAY.grid }) }];
    case 'productGrid':
      return [
        category,
        { key: 'source', label: 'Lấy sản phẩm', type: 'select', options: SOURCE },
        { key: 'sort', label: 'Sắp xếp', type: 'select', options: SORT },
        LIMIT,
        { key: 'display', label: 'Cách xếp', type: 'select', options: opts({ ...DISPLAY, side: 'Banner bên trái + lưới' }) },
        { key: 'showChildren', label: 'Hiện danh mục con', type: 'checkbox' },
        { key: 'badges', label: 'Nhãn trên thẻ', type: 'tags' },
      ];
    case 'productTabs':
      return [LIMIT, { key: 'tabs', label: 'Số thẻ danh mục', type: 'number' }];
    case 'spotlight':
      return [{ key: 'source', label: 'Lấy sản phẩm', type: 'select', options: SOURCE }, category, { key: 'index', label: 'Vị trí trong danh sách (từ 0)', type: 'number' }];
    case 'vouchers':
    case 'brands':
      return [LIMIT];
    case 'story':
      return [{ key: 'text', label: 'Nội dung', type: 'textarea' }, { key: 'image', label: 'Ảnh', type: 'image', wide: true }, { key: 'emoji', label: 'Hình (emoji) khi không có ảnh' }, { key: 'button', label: 'Chữ trên nút' }, LINK, { key: 'reverse', label: 'Ảnh bên phải', type: 'checkbox' }];
    case 'stats':
      return [items('Con số', [{ key: 'value', label: 'Con số' }, { key: 'label', label: 'Ý nghĩa' }], { value: '100+', label: 'khách hàng' })];
    case 'articles':
      return [{ key: 'articleType', label: 'Loại bài', type: 'select', options: opts({ 'tin-tuc': 'Tin tức', 'khuyen-mai': 'Khuyến mãi', 'chinh-sach': 'Chính sách' }) }, LIMIT];
    case 'newsletter':
      return [{ key: 'placeholder', label: 'Chữ gợi ý' }, { key: 'button', label: 'Chữ trên nút' }];
    case 'showrooms':
      return [items('Cửa hàng', [{ key: 'name', label: 'Tên' }, { key: 'address', label: 'Địa chỉ' }, { key: 'phone', label: 'Điện thoại' }, { key: 'hours', label: 'Giờ mở cửa' }], { name: 'Cửa hàng', address: '', phone: '', hours: '' })];
    case 'html':
      return [{ key: 'html', label: 'Nội dung', type: 'html' }, { key: 'width', label: 'Khung', type: 'select', options: opts({ '': 'Trong khung trắng, có tiêu đề', bare: 'Không khung', full: 'Tràn hết bề ngang màn hình' }) }];
    case 'features':
      return [COLS, items('Ô', [{ key: 'title', label: 'Tiêu đề' }, { key: 'icon', label: 'Biểu tượng (emoji)' }, { key: 'text', label: 'Mô tả', type: 'textarea' }, { key: 'image', label: 'Ảnh (thay biểu tượng)', type: 'image', wide: true }, LINK], { icon: '✅', title: 'Tiêu đề', text: '', link: '' })];
    case 'gallery':
      return [COLS, { key: 'ratio', label: 'Tỉ lệ ảnh', type: 'select', options: opts({ '1/1': 'Vuông', '4/3': 'Ngang 4:3', '16/9': 'Ngang 16:9', '3/4': 'Đứng 3:4', '5/2': 'Dải logo' }) }, { key: 'fit', label: 'Cách đặt ảnh', type: 'select', options: opts({ '': 'Cắt cho đầy ô', contain: 'Hiện trọn ảnh (logo)' }) }, items('Ảnh', [{ key: 'image', label: 'Ảnh', type: 'image', wide: true }, { key: 'caption', label: 'Chú thích' }, LINK], { image: '', caption: '', link: '' })];
    case 'video':
      return [{ key: 'url', label: 'Link YouTube hoặc file MP4', wide: true }, { key: 'poster', label: 'Ảnh bìa (MP4)', type: 'image', wide: true }];
    case 'faq':
      return [items('Câu hỏi', [{ key: 'question', label: 'Câu hỏi', wide: true }, { key: 'answer', label: 'Trả lời', type: 'textarea' }], { question: 'Câu hỏi?', answer: '' })];
    case 'testimonials':
      return [COLS, items('Nhận xét', [{ key: 'name', label: 'Tên khách' }, { key: 'role', label: 'Nghề nghiệp / nơi ở' }, { key: 'text', label: 'Nhận xét', type: 'textarea' }, { key: 'image', label: 'Ảnh', type: 'image', wide: true }], { name: 'Tên khách', role: '', text: '', image: '' })];
    case 'map':
      return [{ key: 'address', label: 'Địa chỉ', wide: true, help: 'Bỏ trống thì lấy địa chỉ trong Cấu hình chung.' }, { key: 'height', label: 'Chiều cao (px)', type: 'number' }];
    case 'spacer':
      return [{ key: 'height', label: 'Chiều cao (px)', type: 'number' }, { key: 'line', label: 'Có đường kẻ', type: 'checkbox' }];
    case 'footerInfo':
      return [
        { key: 'text', label: 'Giới thiệu', type: 'textarea', help: 'Bỏ trống thì lấy Thông tin công ty trong Cấu hình chung. Địa chỉ, hotline, mạng xã hội cũng lấy ở đó.' },
        { key: 'logo', label: 'Logo riêng cho chân trang', type: 'image', wide: true },
        { key: 'showLogo', label: 'Hiện logo thay cho tên', type: 'checkbox' },
        { key: 'showAddress', label: 'Hiện địa chỉ', type: 'checkbox' },
        { key: 'showContact', label: 'Hiện hotline, email', type: 'checkbox' },
        { key: 'showHours', label: 'Hiện giờ làm việc', type: 'checkbox' },
        { key: 'showSocial', label: 'Hiện mạng xã hội', type: 'checkbox' },
      ];
    case 'footerMenu':
      return [
        { key: 'menuId', label: 'Lấy từ cột trong màn Menu', type: 'select', options: [{ value: null, label: '— không —' }, ...menus.filter((m) => m.location === 'footer' && m.parentId === null).map((m) => ({ value: m.id, label: m.label }))] },
        items('Hoặc tự khai liên kết (có mục nào thì dùng các mục này)', [{ key: 'label', label: 'Nhãn' }, { key: 'url', label: 'Đường dẫn', type: 'link' }], { label: 'Liên kết', url: '/' }),
      ];
    case 'copyright':
      return [{ key: 'text', label: 'Nội dung', wide: true, help: '{nam} là năm hiện tại, {ten} là tên website.' }];
    default:
      return [];
  }
}

const styleFields = (footer: boolean): Field[] => [
  ...(footer ? [{ key: 'span', label: 'Bề rộng cột (1-12, cả hàng là 12)', type: 'number' } as Field] : []),
  { key: 'bg', label: 'Màu nền', type: 'color' },
  { key: 'color', label: 'Màu chữ', type: 'color' },
  { key: 'bgImage', label: 'Ảnh nền', type: 'image', wide: true },
  { key: 'padY', label: 'Đệm trên và dưới (px)', type: 'number' },
  { key: 'align', label: 'Canh chữ', type: 'select', options: opts({ '': 'Mặc định', center: 'Giữa', right: 'Phải' }) },
  ...(footer
    ? []
    : [
        { key: 'cols', label: 'Số cột sản phẩm', type: 'number' } as Field,
        { key: 'mobileCols', label: 'Số cột sản phẩm trên điện thoại', type: 'number' } as Field,
        { key: 'full', label: 'Nền tràn hết bề ngang màn hình', type: 'checkbox' } as Field,
      ]),
  { key: 'hide', label: 'Ẩn trên', type: 'select', options: opts({ '': 'Không ẩn', mobile: 'Điện thoại', desktop: 'Máy tính' }) },
  { key: 'cls', label: 'Lớp CSS riêng', help: 'Dùng cùng ô CSS tùy biến của giao diện.' },
];

/** Loại khối chỉ có nghĩa ở chân trang. */
export const FOOTER_ONLY = ['footerInfo', 'footerMenu', 'copyright'];
const NO_TITLE = ['hero', 'usp', 'banners', 'spacer', 'footerInfo', 'copyright'];

/** Gợi ý đường dẫn cho mọi ô liên kết trong form. */
export function LinkSuggestions() {
  const { site, categories } = useSite();
  const links = useMemo(() => {
    const m = new Map([['/', 'Trang chủ'], ['/tim-kiem', 'Tất cả sản phẩm'], ['/tim-kiem?discount=1', 'Khuyến mãi'], ['/lien-he', 'Liên hệ'], ['/tra-cuu-don', 'Tra cứu đơn'], ['/gio-hang', 'Giỏ hàng'], ['/bai-viet/tin-tuc', 'Tin tức']]);
    categories.forEach((c) => m.set(`/danh-muc/${c.slug}`, c.name));
    site?.menus.forEach((x) => x.url.startsWith('/') && !m.has(x.url) && m.set(x.url, x.label));
    return [...m];
  }, [site, categories]);
  return (
    <datalist id="site-links">
      {links.map(([url, label]) => (
        <option key={url} value={url}>
          {label}
        </option>
      ))}
    </datalist>
  );
}

/** Form của một khối, sinh từ mô tả ở trên. Khóa lạ trong JSON được giữ nguyên. */
export function BlockForm({ panel, onChange }: { panel: Panel; onChange: (p: Panel) => void }) {
  const { site, categories } = useSite();
  const cfg = parseJson<Cfg | null>(panel.configJson, null);
  if (!cfg) return <div className="err">Cấu hình JSON của khối này bị lỗi. Mở phần JSON để sửa.</div>;
  const footer = panel.position === 'footer';
  const save = (c: Cfg) => onChange({ ...panel, configJson: JSON.stringify(c, null, 2) });
  const fromCategory = (c: Cfg) => (c.categorySlug ? c.categorySlug : c.categoryIndex != null ? `#${c.categoryIndex}` : '');
  const fields = fieldsOf(panel.type, categories, site?.menus ?? []);
  // Khối lấy theo danh mục thì tiêu đề tự theo tên danh mục, trừ khi quản trị đã tự đặt.
  const autoTitle = panel.type === 'productGrid' && cfg.categoryIndex != null && !cfg.categorySlug && !cfg.keepTitle;
  return (
    <>
      {!NO_TITLE.includes(panel.type) && (
        <div className="form admin-form">
          <label className="span-2">
            <span>Tiêu đề</span>
            <input
              value={autoTitle ? '' : (panel.title ?? '')}
              placeholder={autoTitle ? 'Theo tên danh mục' : ''}
              onChange={(e) => onChange({ ...panel, title: e.target.value, configJson: panel.type === 'productGrid' ? JSON.stringify({ ...cfg, keepTitle: e.target.value !== '' }, null, 2) : panel.configJson })}
            />
          </label>
        </div>
      )}
      <RecordForm
        fields={fields}
        row={{ ...cfg, _category: fromCategory(cfg) } as Cfg}
        onChange={({ _category, ...c }) => {
          if (_category !== fromCategory(cfg)) {
            const v = String(_category ?? '');
            delete c.categoryIndex;
            c.categorySlug = v.startsWith('#') ? '' : v;
            if (v.startsWith('#')) c.categoryIndex = Number(v.slice(1));
          }
          save(c);
        }}
      />
      <details className="dz-more">
        <summary>Kiểu dáng của khối</summary>
        <RecordForm fields={styleFields(footer)} row={(cfg.style ?? {}) as Cfg} onChange={(style) => save({ ...cfg, style: Object.fromEntries(Object.entries(style as BlockStyle).filter(([, v]) => v !== '' && v != null && v !== false)) })} />
      </details>
    </>
  );
}

export const newPanel = (type: string, over: Partial<Panel>): Panel => ({
  id: 0,
  themeCode: null,
  pageKey: 'home',
  position: 'main',
  type,
  title: NO_TITLE.includes(type) || FOOTER_ONLY.includes(type) ? '' : PANEL_TYPES[type].label.replace(/ \(.*/, ''),
  configJson: JSON.stringify(PANEL_TYPES[type].template, null, 2),
  sortOrder: 0,
  isActive: true,
  ...over,
});
