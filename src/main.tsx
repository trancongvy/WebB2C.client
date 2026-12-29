import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { ShopLayout } from './layout';
import { SiteProvider } from './site';
import { AccountPage, ArticleListPage, ArticlePage, CartPage, CategoryPage, ContactPage, HomePage, NotFound, OrderSuccessPage, ProductPage, TrackOrderPage } from './pages/shop';
import { BuildPcPage } from './pages/buildpc';
import {
  AdminLayout,
  AdminLogin,
  ArticlesAdmin,
  BrandsAdmin,
  BuildSlotsAdmin,
  CategoriesAdmin,
  CustomersAdmin,
  Dashboard,
  MenusAdmin,
  PanelsAdmin,
  SettingsAdmin,
  UsersAdmin,
} from './admin/pages';
import { CdtEngineAdmin, OrderDetailAdmin, OrdersAdmin, ProductsAdmin, ShipmentsAdmin } from './admin/commerce';
import { Designer } from './admin/designer';
import { HtmlFrames } from './htmlframe';
import { LeadsAdmin, ThemesAdmin, VouchersAdmin } from './admin/platform';
import './styles.css';
import './themes.css';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollTop />
      <HtmlFrames />
      <SiteProvider>
        <Routes>
          <Route element={<ShopLayout />}>
            <Route index element={<HomePage />} />
            <Route path="danh-muc/:slug" element={<CategoryPage />} />
            <Route path="tim-kiem" element={<CategoryPage />} />
            <Route path="san-pham/:slug" element={<ProductPage />} />
            <Route path="buildpc" element={<BuildPcPage />} />
            <Route path="gio-hang" element={<CartPage />} />
            <Route path="dat-hang-thanh-cong/:code" element={<OrderSuccessPage />} />
            <Route path="lien-he" element={<ContactPage />} />
            <Route path="tra-cuu-don" element={<TrackOrderPage />} />
            <Route path="bai-viet/:type" element={<ArticleListPage />} />
            <Route path="tin/:slug" element={<ArticlePage />} />
            <Route path="trang/:slug" element={<ArticlePage staticPage />} />
            <Route path="tai-khoan" element={<AccountPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="admin/login" element={<AdminLogin />} />
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="don-hang" element={<OrdersAdmin />} />
            <Route path="don-hang/:id" element={<OrderDetailAdmin />} />
            <Route path="giao-hang" element={<ShipmentsAdmin />} />
            <Route path="yeu-cau" element={<LeadsAdmin />} />
            <Route path="voucher" element={<VouchersAdmin />} />
            <Route path="khach-hang" element={<CustomersAdmin />} />
            <Route path="san-pham" element={<ProductsAdmin />} />
            <Route path="danh-muc" element={<CategoriesAdmin />} />
            <Route path="thuong-hieu" element={<BrandsAdmin />} />
            <Route path="build-pc" element={<BuildSlotsAdmin />} />
            <Route path="menu" element={<MenusAdmin />} />
            <Route path="panel" element={<PanelsAdmin />} />
            <Route path="thiet-ke" element={<Designer />} />
            <Route path="theme" element={<ThemesAdmin />} />
            <Route path="bai-viet" element={<ArticlesAdmin />} />
            <Route path="cau-hinh" element={<SettingsAdmin />} />
            <Route path="cdtengine" element={<CdtEngineAdmin />} />
            <Route path="tai-khoan" element={<UsersAdmin />} />
          </Route>
        </Routes>
      </SiteProvider>
    </BrowserRouter>
  </StrictMode>,
);
