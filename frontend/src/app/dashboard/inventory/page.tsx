'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { useSessionStore } from '@/store/use-session-store';
import Modal from '@/components/ui/modal';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import {
  Package,
  Plus,
  Search,
  Loader2,
  X,
  AlertTriangle,
  ArrowDownUp,
  TrendingUp,
  TrendingDown,
  RefreshCcw,
  Trash2,
  Eye,
} from 'lucide-react';

const MOVEMENT_TYPE_COLORS: Record<string, string> = {
  PURCHASE: 'bg-emerald-100 text-emerald-700',
  RETURNED: 'bg-blue-100 text-blue-700',
  ADJUSTMENT: 'bg-amber-100 text-amber-700',
  USED: 'bg-red-100 text-red-700',
  EXPIRED: 'bg-orange-100 text-orange-700',
  SALE: 'bg-purple-100 text-purple-700',
};

const MOVEMENT_TYPE_ICONS: Record<string, any> = {
  PURCHASE: TrendingUp,
  RETURNED: RefreshCcw,
  ADJUSTMENT: ArrowDownUp,
  USED: TrendingDown,
  EXPIRED: Trash2,
  SALE: Package,
};

export default function InventoryPage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const canManage = user?.role === 'CLINIC_OWNER' || user?.role === 'ACCOUNTANT';
  const canRecordMovement = canManage || user?.role === 'DOCTOR' || user?.role === 'NURSE' || user?.role === 'RECEPTIONIST' || user?.role === 'LABORATORY_STAFF';

  const [activeTab, setActiveTab] = useState<'items' | 'low-stock' | 'movements'>('items');

  // Data states
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [lowStockItems, setLowStockItems] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);

  // Loading states
  const [loadingItems, setLoadingItems] = useState(true);
  const [loadingLowStock, setLoadingLowStock] = useState(false);
  const [loadingMovements, setLoadingMovements] = useState(false);

  // Pagination
  const [itemsPage, setItemsPage] = useState(1);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [itemsLimit] = useState(20);
  const [movementsPage, setMovementsPage] = useState(1);
  const [movementsTotal, setMovementsTotal] = useState(0);
  const [movementsLimit] = useState(20);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Modals
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<any>(null);
  const [deleteConfirmCategory, setDeleteConfirmCategory] = useState<any>(null);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementItemId, setMovementItemId] = useState('');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  // Form states
  const [submitting, setSubmitting] = useState(false);
  const [itemForm, setItemForm] = useState({
    name: '',
    categoryId: '',
    sku: '',
    description: '',
    unit: 'unit',
    costPrice: '0',
    sellPrice: '0',
    quantity: '0',
    minStock: '0',
    expiryDate: '',
    supplier: '',
  });
  const [movementForm, setMovementForm] = useState({
    type: 'PURCHASE',
    quantity: '1',
    reason: '',
    reference: '',
    notes: '',
  });
  const [categoryForm, setCategoryForm] = useState({ name: '', color: '#64748b' });

  // ─── Data fetching ─────────────────────────────────────────────────────────

  const fetchCategories = useCallback(async () => {
    try {
      const res = await apiClient.get('/inventory/categories');
      setCategories(res.data?.data || res.data || []);
    } catch {
      // silent
    }
  }, []);

  const fetchItems = useCallback(async (page = 1, search = searchQuery, cat = categoryFilter) => {
    setLoadingItems(true);
    try {
      const params: any = { page, limit: itemsLimit };
      if (search) params.search = search;
      if (cat) params.categoryId = cat;
      const res = await apiClient.get('/inventory/items', { params });
      const data = res.data?.data || res.data || [];
      const meta = res.data?.meta || {};
      setItems(data);
      setItemsPage(page);
      setItemsTotal(meta.total || 0);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.load_items_failed'));
    } finally {
      setLoadingItems(false);
    }
  }, [searchQuery, categoryFilter, itemsLimit, t]);

  const fetchLowStock = useCallback(async () => {
    setLoadingLowStock(true);
    try {
      const res = await apiClient.get('/inventory/items/low-stock');
      setLowStockItems(res.data?.data || res.data || []);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.load_low_stock_failed'));
    } finally {
      setLoadingLowStock(false);
    }
  }, [t]);

  const fetchMovements = useCallback(async (page = 1) => {
    setLoadingMovements(true);
    try {
      const res = await apiClient.get('/inventory/movements', {
        params: { page, limit: movementsLimit },
      });
      const data = res.data?.data || res.data || [];
      const meta = res.data?.meta || {};
      setMovements(data);
      setMovementsPage(page);
      setMovementsTotal(meta.total || 0);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.load_movements_failed'));
    } finally {
      setLoadingMovements(false);
    }
  }, [movementsLimit, t]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    if (activeTab === 'items') {
      fetchItems(1, searchQuery, categoryFilter);
    } else if (activeTab === 'low-stock') {
      fetchLowStock();
    } else if (activeTab === 'movements') {
      fetchMovements(1);
    }
  }, [activeTab]);

  // ─── Search debounce ───────────────────────────────────────────────────────

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'items') {
        fetchItems(1, searchQuery, categoryFilter);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery, categoryFilter]);

  // ─── Item modal handlers ───────────────────────────────────────────────────

  function openAddItem() {
    setEditItem(null);
    setItemForm({
      name: '', categoryId: '', sku: '', description: '',
      unit: 'unit', costPrice: '0', sellPrice: '0', quantity: '0',
      minStock: '0', expiryDate: '', supplier: '',
    });
    setItemModalOpen(true);
  }

  function openEditItem(item: any) {
    setEditItem(item);
    setItemForm({
      name: item.name || '',
      categoryId: item.category_id || '',
      sku: item.sku || '',
      description: item.description || '',
      unit: item.unit || 'unit',
      costPrice: String(item.cost_price ?? '0'),
      sellPrice: String(item.sell_price ?? '0'),
      quantity: String(item.quantity ?? '0'),
      minStock: String(item.min_stock ?? '0'),
      expiryDate: item.expiry_date ? item.expiry_date.split('T')[0] : '',
      supplier: item.supplier || '',
    });
    setItemModalOpen(true);
  }

  async function submitItem() {
    if (!itemForm.name.trim()) {
      toast.error(t('inventory.name_required'));
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: itemForm.name.trim(),
        categoryId: itemForm.categoryId || null,
        sku: itemForm.sku || null,
        description: itemForm.description || null,
        unit: itemForm.unit || 'unit',
        costPrice: parseFloat(itemForm.costPrice) || 0,
        sellPrice: parseFloat(itemForm.sellPrice) || 0,
        quantity: parseInt(itemForm.quantity) || 0,
        minStock: parseInt(itemForm.minStock) || 0,
        expiryDate: itemForm.expiryDate || null,
        supplier: itemForm.supplier || null,
      };
      if (editItem) {
        await apiClient.patch(`/inventory/items/${editItem.id}`, payload);
        toast.success(t('inventory.item_updated'));
      } else {
        await apiClient.post('/inventory/items', payload);
        toast.success(t('inventory.item_created'));
      }
      setItemModalOpen(false);
      fetchItems(itemsPage, searchQuery, categoryFilter);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.submit_failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteItem(item: any) {
    setDeleteConfirmItem(item);
  }

  async function confirmDeleteItem() {
    const item = deleteConfirmItem;
    if (!item) return;
    try {
      await apiClient.delete(`/inventory/items/${item.id}`);
      toast.success(t('inventory.item_deleted'));
      fetchItems(itemsPage, searchQuery, categoryFilter);
      if (detailModalOpen && selectedItem?.id === item.id) {
        setDetailModalOpen(false);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.delete_failed'));
    } finally {
      setDeleteConfirmItem(null);
    }
  }

  // ─── Movement modal ────────────────────────────────────────────────────────

  function openMovementModal(itemId: string) {
    setMovementItemId(itemId);
    setMovementForm({ type: 'PURCHASE', quantity: '1', reason: '', reference: '', notes: '' });
    setMovementModalOpen(true);
  }

  async function submitMovement() {
    const qty = parseInt(movementForm.quantity);
    if (!qty || qty < 1) {
      toast.error(t('inventory.quantity_required'));
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post(`/inventory/items/${movementItemId}/movements`, {
        type: movementForm.type,
        quantity: qty,
        reason: movementForm.reason || null,
        reference: movementForm.reference || null,
        notes: movementForm.notes || null,
      });
      toast.success(t('inventory.movement_recorded'));
      setMovementModalOpen(false);
      fetchItems(itemsPage, searchQuery, categoryFilter);
      if (activeTab === 'low-stock') fetchLowStock();
      if (detailModalOpen && selectedItem?.id === movementItemId) {
        // Refresh detail
        const res = await apiClient.get(`/inventory/items/${movementItemId}`);
        setSelectedItem(res.data);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.movement_failed'));
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Category modal ────────────────────────────────────────────────────────

  function openCategoryModal() {
    setCategoryForm({ name: '', color: '#64748b' });
    setCategoryModalOpen(true);
  }

  async function submitCategory() {
    if (!categoryForm.name.trim()) {
      toast.error(t('inventory.category_name_required'));
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/inventory/categories', {
        name: categoryForm.name.trim(),
        color: categoryForm.color,
      });
      toast.success(t('inventory.category_created'));
      setCategoryModalOpen(false);
      fetchCategories();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.submit_failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteCategory(cat: any) {
    setDeleteConfirmCategory(cat);
  }

  async function confirmDeleteCategory() {
    const cat = deleteConfirmCategory;
    if (!cat) return;
    try {
      await apiClient.delete(`/inventory/categories/${cat.id}`);
      toast.success(t('inventory.category_deleted'));
      fetchCategories();
      if (categoryFilter === cat.id) setCategoryFilter('');
      fetchItems(1, searchQuery, categoryFilter === cat.id ? '' : categoryFilter);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.delete_failed'));
    } finally {
      setDeleteConfirmCategory(null);
    }
  }

  // ─── Item detail ──────────────────────────────────────────────────────────

  async function openItemDetail(item: any) {
    try {
      const res = await apiClient.get(`/inventory/items/${item.id}`);
      setSelectedItem(res.data);
      setDetailModalOpen(true);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('inventory.load_item_failed'));
    }
  }

  // ─── Pagination helpers ───────────────────────────────────────────────────

  const itemsTotalPages = Math.ceil(itemsTotal / itemsLimit);
  const movementsTotalPages = Math.ceil(movementsTotal / movementsLimit);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Breadcrumbs */}
      <Breadcrumbs items={[{ label: t('nav.inventory', 'Inventory'), href: '/dashboard/inventory' }]} />

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('nav.inventory', 'Inventory')}</h1>
          <p className="text-sm text-slate-500 mt-1">{t('inventory.subtitle', 'Manage clinic stock and supplies')}</p>
        </div>
        <div className="flex gap-2">
          {canManage && (
            <Button onClick={openCategoryModal} className="bg-slate-600 hover:bg-slate-500">
              <Package className="w-4 h-4" />
              {t('inventory.add_category', 'Add Category')}
            </Button>
          )}
          {canManage && (
            <Button onClick={openAddItem}>
              <Plus className="w-4 h-4" />
              {t('inventory.add_item', 'Add Item')}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-700">
        {(['items', 'low-stock', 'movements'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            {tab === 'items' && t('inventory.tab_items', 'Items')}
            {tab === 'low-stock' && (
              <span className="flex items-center gap-1.5">
                {t('inventory.tab_low_stock', 'Low Stock')}
                {lowStockItems.length > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 text-[10px] font-bold bg-red-100 text-red-600 rounded-full">
                    {lowStockItems.length}
                  </span>
                )}
              </span>
            )}
            {tab === 'movements' && t('inventory.tab_movements', 'Movements')}
          </button>
        ))}
      </div>

      {/* ─── Items Tab ─────────────────────────────────────────────────── */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder={t('inventory.search_placeholder', 'Search items...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); }}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
            >
              <option value="">{t('inventory.all_categories', 'All Categories')}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            {loadingItems ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-slate-400">
                <Package className="w-10 h-10 mb-3" />
                <p>{t('inventory.no_items', 'No inventory items found')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_item', 'Item')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_category', 'Category')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_sku', 'SKU')}</th>
                      <th className="px-4 py-3.5 text-right font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_qty', 'Qty')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_unit', 'Unit')}</th>
                      <th className="px-4 py-3.5 text-right font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_sell', 'Sell Price')}</th>
                      <th className="px-4 py-3.5 text-right font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_cost', 'Cost')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_expiry', 'Expiry')}</th>
                      <th className="px-4 py-3.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {items.map((item) => {
                      const isLow = item.quantity <= item.min_stock;
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                          onClick={() => openItemDetail(item)}
                        >
                          <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">{item.name}</td>
                          <td className="px-4 py-3.5">
                            {item.category ? (
                              <span
                                className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                                style={{ backgroundColor: item.category.color || '#64748b' }}
                              >
                                {item.category.name}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-slate-500 font-mono text-xs">{item.sku || '—'}</td>
                          <td className="px-4 py-3.5 text-right">
                            <span className={`font-bold ${isLow ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                              {item.quantity}
                            </span>
                            {isLow && <AlertTriangle className="inline w-3 h-3 ml-1 text-red-500" />}
                          </td>
                          <td className="px-4 py-3.5 text-slate-500">{item.unit}</td>
                          <td className="px-4 py-3.5 text-right text-slate-700 dark:text-slate-300">{parseFloat(item.sell_price || 0).toFixed(2)}</td>
                          <td className="px-4 py-3.5 text-right text-slate-500">{parseFloat(item.cost_price || 0).toFixed(2)}</td>
                          <td className="px-4 py-3.5 text-slate-500 text-xs">
                            {item.expiry_date ? new Date(item.expiry_date).toLocaleDateString() : '—'}
                          </td>
                          <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => openMovementModal(item.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                                title={t('inventory.record_movement')}
                              >
                                <RefreshCcw className="w-4 h-4" />
                              </button>
                              {canManage && (
                                <>
                                  <button
                                    onClick={() => openEditItem(item)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors"
                                    title={t('inventory.edit')}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => deleteItem(item)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                    title={t('inventory.delete')}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {itemsTotalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs text-slate-500">
                  {t('inventory.showing', 'Showing')} {(itemsPage - 1) * itemsLimit + 1}–{Math.min(itemsPage * itemsLimit, itemsTotal)} {t('inventory.of', 'of')} {itemsTotal}
                </p>
                <div className="flex gap-1">
                  <button
                    onClick={() => fetchItems(itemsPage - 1)}
                    disabled={itemsPage <= 1}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t('common.prev', 'Prev')}
                  </button>
                  <button
                    onClick={() => fetchItems(itemsPage + 1)}
                    disabled={itemsPage >= itemsTotalPages}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t('common.next', 'Next')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Low Stock Tab ─────────────────────────────────────────────── */}
      {activeTab === 'low-stock' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          {loadingLowStock ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
            </div>
          ) : lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-slate-400">
              <AlertTriangle className="w-10 h-10 mb-3" />
              <p>{t('inventory.no_low_stock', 'No low-stock alerts')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                    <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_item', 'Item')}</th>
                    <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_category', 'Category')}</th>
                    <th className="px-4 py-3.5 text-right font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_qty', 'Current Qty')}</th>
                    <th className="px-4 py-3.5 text-right font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_min_stock', 'Min Stock')}</th>
                    <th className="px-4 py-3.5 text-right font-semibold text-red-600 dark:text-red-400">{t('inventory.th_deficit', 'Deficit')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {lowStockItems.map((item) => {
                    const deficit = (item.min_stock || 0) - (item.quantity || 0);
                    const isZero = item.quantity === 0;
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer ${isZero ? 'bg-red-50/50 dark:bg-red-950/20' : ''}`}
                        onClick={() => openItemDetail(item)}
                      >
                        <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2">
                            {isZero && <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                            {item.name}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {item.category ? (
                            <span
                              className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: item.category.color || '#64748b' }}
                            >
                              {item.category.name}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </td>
                        <td className={`px-4 py-3.5 text-right font-bold ${isZero ? 'text-red-600 dark:text-red-400' : 'text-red-500'}`}>
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3.5 text-right text-slate-500">{item.min_stock}</td>
                        <td className="px-4 py-3.5 text-right font-bold text-red-600 dark:text-red-400">{deficit}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── Movements Tab ─────────────────────────────────────────────── */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            {loadingMovements ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
              </div>
            ) : movements.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-slate-400">
                <ArrowDownUp className="w-10 h-10 mb-3" />
                <p>{t('inventory.no_movements', 'No movements recorded')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_date', 'Date')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_item', 'Item')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_type', 'Type')}</th>
                      <th className="px-4 py-3.5 text-right font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_qty', 'Qty')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_reason', 'Reason')}</th>
                      <th className="px-4 py-3.5 text-left font-semibold text-slate-600 dark:text-slate-400">{t('inventory.th_user', 'By')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {movements.map((m) => {
                      const isPositive = ['PURCHASE', 'RETURNED', 'ADJUSTMENT'].includes(m.type);
                      const Icon = MOVEMENT_TYPE_ICONS[m.type] || ArrowDownUp;
                      return (
                        <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                            {new Date(m.created_at).toLocaleString()}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                            {m.item?.name || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${MOVEMENT_TYPE_COLORS[m.type] || 'bg-slate-100 text-slate-600'}`}>
                              <Icon className="w-3 h-3" />
                              {m.type}
                            </span>
                          </td>
                          <td className={`px-4 py-3.5 text-right font-bold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                            {isPositive ? '+' : '-'}{m.quantity}
                          </td>
                          <td className="px-4 py-3.5 text-slate-500 text-xs">
                            {m.reason || m.reference || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-slate-500 text-xs">
                            {m.user ? `${m.user.first_name || ''} ${m.user.last_name || ''}`.trim() : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {movementsTotalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs text-slate-500">
                  {t('inventory.showing', 'Showing')} {(movementsPage - 1) * movementsLimit + 1}–{Math.min(movementsPage * movementsLimit, movementsTotal)} {t('inventory.of', 'of')} {movementsTotal}
                </p>
                <div className="flex gap-1">
                  <button
                    onClick={() => fetchMovements(movementsPage - 1)}
                    disabled={movementsPage <= 1}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t('common.prev', 'Prev')}
                  </button>
                  <button
                    onClick={() => fetchMovements(movementsPage + 1)}
                    disabled={movementsPage >= movementsTotalPages}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-600 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t('common.next', 'Next')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Add/Edit Item Modal ─────────────────────────────────────────── */}
      <Modal
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editItem ? t('inventory.edit_item', 'Edit Item') : t('inventory.add_item', 'Add Item')}
        maxWidth="max-w-xl"
      >
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.name', 'Name')} *</label>
            <Input value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder={t('inventory.name_placeholder', 'Item name')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.category', 'Category')}</label>
              <select
                value={itemForm.categoryId}
                onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
              >
                <option value="">— {t('inventory.no_category', 'No Category')} —</option>
                {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.sku', 'SKU')}</label>
              <Input value={itemForm.sku} onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })} placeholder="SKU-001" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.description', 'Description')}</label>
            <textarea
              value={itemForm.description}
              onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              className="w-full min-h-20 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-100"
              placeholder={t('inventory.description_placeholder', 'Optional description...')}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.unit', 'Unit')}</label>
              <Input value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} placeholder="box" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.cost_price', 'Cost Price')}</label>
              <Input type="number" step="0.01" min="0" value={itemForm.costPrice} onChange={(e) => setItemForm({ ...itemForm, costPrice: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.sell_price', 'Sell Price')}</label>
              <Input type="number" step="0.01" min="0" value={itemForm.sellPrice} onChange={(e) => setItemForm({ ...itemForm, sellPrice: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.quantity', 'Quantity')}</label>
              <Input type="number" min="0" value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.min_stock', 'Min Stock')}</label>
              <Input type="number" min="0" value={itemForm.minStock} onChange={(e) => setItemForm({ ...itemForm, minStock: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.expiry_date', 'Expiry Date')}</label>
              <Input type="date" value={itemForm.expiryDate} onChange={(e) => setItemForm({ ...itemForm, expiryDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.supplier', 'Supplier')}</label>
            <Input value={itemForm.supplier} onChange={(e) => setItemForm({ ...itemForm, supplier: e.target.value })} placeholder={t('inventory.supplier_placeholder', 'Supplier name')} />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-700">
            <Button variant="secondary" onClick={() => setItemModalOpen(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button onClick={submitItem} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editItem ? t('common.save', 'Save') : t('inventory.create', 'Create')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ─── Record Movement Modal ─────────────────────────────────────── */}
      <Modal
        isOpen={movementModalOpen}
        onClose={() => setMovementModalOpen(false)}
        title={t('inventory.record_movement', 'Record Stock Movement')}
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.movement_type', 'Movement Type')} *</label>
            <select
              value={movementForm.type}
              onChange={(e) => setMovementForm({ ...movementForm, type: e.target.value })}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
            >
              <option value="PURCHASE">{t('inventory.type_PURCHASE', 'Purchase (Stock In)')}</option>
              <option value="RETURNED">{t('inventory.type_RETURNED', 'Returned (Stock In)')}</option>
              <option value="ADJUSTMENT">{t('inventory.type_ADJUSTMENT', 'Adjustment (Stock In)')}</option>
              <option value="USED">{t('inventory.type_USED', 'Used (Stock Out)')}</option>
              <option value="EXPIRED">{t('inventory.type_EXPIRED', 'Expired (Stock Out)')}</option>
              <option value="SALE">{t('inventory.type_SALE', 'Sale (Stock Out)')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.quantity', 'Quantity')} *</label>
            <Input type="number" min="1" value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.reason', 'Reason')}</label>
            <Input value={movementForm.reason} onChange={(e) => setMovementForm({ ...movementForm, reason: e.target.value })} placeholder={t('inventory.reason_placeholder', 'e.g., Monthly restock, Treatment use')} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.reference', 'Reference')}</label>
            <Input value={movementForm.reference} onChange={(e) => setMovementForm({ ...movementForm, reference: e.target.value })} placeholder={t('inventory.reference_placeholder', 'Invoice/Order number')} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.notes', 'Notes')}</label>
            <textarea
              value={movementForm.notes}
              onChange={(e) => setMovementForm({ ...movementForm, notes: e.target.value })}
              className="w-full min-h-20 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-700">
            <Button variant="secondary" onClick={() => setMovementModalOpen(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button onClick={submitMovement} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('inventory.record', 'Record')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ─── Item Detail Modal ─────────────────────────────────────────── */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedItem?.name || t('inventory.item_details', 'Item Details')}
        maxWidth="max-w-2xl"
      >
        {selectedItem && (
          <div className="p-6 space-y-6">
            {/* Info grid */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.category', 'Category')}</p>
                <p className="mt-0.5 font-medium text-slate-900 dark:text-white">
                  {selectedItem.category?.name || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.sku', 'SKU')}</p>
                <p className="mt-0.5 font-mono text-slate-700 dark:text-slate-300">{selectedItem.sku || '—'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.unit', 'Unit')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{selectedItem.unit}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.supplier', 'Supplier')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{selectedItem.supplier || '—'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.quantity', 'Current Quantity')}</p>
                <p className={`mt-0.5 font-bold ${selectedItem.quantity <= selectedItem.min_stock ? 'text-red-600' : 'text-emerald-600'}`}>
                  {selectedItem.quantity} {selectedItem.unit}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.min_stock', 'Min Stock')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{selectedItem.min_stock}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.cost_price', 'Cost Price')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{parseFloat(selectedItem.cost_price || 0).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.sell_price', 'Sell Price')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{parseFloat(selectedItem.sell_price || 0).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.expiry_date', 'Expiry Date')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                  {selectedItem.expiry_date ? new Date(selectedItem.expiry_date).toLocaleDateString() : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t('inventory.description', 'Description')}</p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-300">{selectedItem.description || '—'}</p>
              </div>
            </div>

            {/* Recent movements */}
            <div>
              <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
                {t('inventory.recent_movements', 'Recent Movements')}
              </h4>
              {selectedItem.movements && selectedItem.movements.length > 0 ? (
                <div className="space-y-2">
                  {selectedItem.movements.map((m: any) => {
                    const isPositive = ['PURCHASE', 'RETURNED', 'ADJUSTMENT'].includes(m.type);
                    return (
                      <div key={m.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700 last:border-0 text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${MOVEMENT_TYPE_COLORS[m.type] || 'bg-slate-100'}`}>
                            {m.type}
                          </span>
                          <span className="text-slate-500">{m.reason || '—'}</span>
                        </div>
                        <div className="flex items-center gap-3 text-slate-500">
                          <span className={isPositive ? 'text-emerald-600' : 'text-red-600'}>
                            {isPositive ? '+' : '-'}{m.quantity}
                          </span>
                          <span>{new Date(m.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">{t('inventory.no_movements', 'No movements recorded')}</p>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-700">
              <Button variant="secondary" onClick={() => setDetailModalOpen(false)}>{t('common.close', 'Close')}</Button>
              <Button onClick={() => { setDetailModalOpen(false); openMovementModal(selectedItem.id); }}>
                <RefreshCcw className="w-4 h-4" />
                {t('inventory.record_movement', 'Record Movement')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ─── Add Category Modal ─────────────────────────────────────────── */}
      <Modal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={t('inventory.add_category', 'Add Category')}
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.category_name', 'Category Name')} *</label>
            <Input
              value={categoryForm.name}
              onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
              placeholder={t('inventory.category_name_placeholder', 'e.g., Medications, Supplies')}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t('inventory.color', 'Color')}</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={categoryForm.color}
                onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
              />
              <Input
                value={categoryForm.color}
                onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                className="font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-700">
            <Button variant="secondary" onClick={() => setCategoryModalOpen(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button onClick={submitCategory} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('inventory.create', 'Create')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete item confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmItem)}
        onClose={() => setDeleteConfirmItem(null)}
        onConfirm={confirmDeleteItem}
        title={t('inventory.confirm_delete_title', 'Delete Item')}
        message={t('inventory.confirm_delete_item', 'Are you sure you want to delete this item? This action cannot be undone.')}
        confirmLabel={t('common.delete', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        destructive
      />

      {/* Delete category confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmCategory)}
        onClose={() => setDeleteConfirmCategory(null)}
        onConfirm={confirmDeleteCategory}
        title={t('inventory.confirm_delete_category_title', 'Delete Category')}
        message={t('inventory.confirm_delete_category', 'Are you sure you want to delete this category? Items in this category will become uncategorized.')}
        confirmLabel={t('common.delete', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        destructive
      />
    </div>
  );
}
