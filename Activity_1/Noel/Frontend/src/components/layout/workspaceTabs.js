import { PixelKey, PixelCart, PixelClipboard, PixelFile, PixelFlame, PixelFolder, PixelGear, PixelStore } from '../ui/PixelIcons';
import PixelStar from '../ui/PixelStar';

export const workspaceTabs = {
  marketplace: { title: 'Marketplace', icon: PixelFolder },
  'hot-drops': { title: 'Hot Drops', icon: PixelFlame },
  rewards: { title: 'Rewards', icon: PixelStar },
  cart: { title: 'Shopping Cart', icon: PixelCart },
  products: { title: 'Product Details', icon: PixelFile },
  orders: { title: 'My orders', icon: PixelClipboard },
  admin: { title: 'Admin Console', icon: PixelGear },
  seller: { title: 'Seller Center', icon: PixelStore },
  shipping: { title: 'My orders', icon: PixelClipboard, path: '/seller/orders' },
  account: { title: 'My account', icon: PixelKey },
};
