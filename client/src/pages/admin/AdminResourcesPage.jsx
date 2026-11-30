import React, { useEffect, useState, useCallback } from 'react';
import { Plus, ArrowRightLeft, PackagePlus } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageLoader, ErrorBanner } from '../../components/UI';
import { RESOURCE_CATEGORY_OPTIONS, formatDateTime, formatLabel } from '../../utils/constants';

export function AdminResourcesPage() {
  const { addToast } = useToast();
  const [resources, setResources] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newRes, setNewRes] = useState({
    name: '',
    category: 'food_packets',
    unit: 'packets',
    totalQuantity: 100,
    reorderThreshold: 20,
    storageLocationName: 'Central Relief Depot',
  });

  const [allocForm, setAllocForm] = useState({
    resourceId: '',
    type: 'mission_allocation',
    quantity: 10,
    incidentId: '',
    targetShelterId: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [rRes, aRes, sRes, iRes] = await Promise.all([
        api.get('/resources'),
        api.get('/resources/allocations'),
        api.get('/shelters'),
        api.get('/incidents?limit=30'),
      ]);
      const resList = rRes.data.data || [];
      setResources(resList);
      setAllocations(aRes.data.data || []);
      setShelters(sRes.data.data || []);
      setIncidents(iRes.data.data || []);
      if (resList.length && !allocForm.resourceId) {
        setAllocForm((f) => ({ ...f, resourceId: resList[0]._id }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [allocForm.resourceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/resources', newRes);
      addToast('Resource added to inventory.', 'success');
      setNewRes({
        name: '',
        category: 'food_packets',
        unit: 'packets',
        totalQuantity: 100,
        reorderThreshold: 20,
        storageLocationName: 'Central Relief Depot',
      });
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/resources/allocate', {
        ...allocForm,
        quantity: Number(allocForm.quantity),
        incidentId: allocForm.type === 'mission_allocation' ? allocForm.incidentId || null : null,
        targetShelterId: allocForm.type === 'camp_transfer' ? allocForm.targetShelterId || null : null,
      });
      addToast('Resource allocation / transfer recorded.', 'success');
      setAllocForm((f) => ({ ...f, notes: '' }));
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleRestock = async (resItem) => {
    const qtyStr = window.prompt(`Restock quantity to add to "${resItem.name}" (${resItem.unit}):`, '50');
    const qty = Number(qtyStr);
    if (!qty || qty <= 0) return;
    try {
      await api.patch(`/resources/${resItem._id}`, { restockQuantity: qty });
      addToast(`Restocked +${qty} ${resItem.unit}.`, 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Resource & Inventory Management"
      subtitle="Track relief stock, allocate supplies to active missions, transfer between camps, and monitor low-stock alerts"
    >
      <div className="space-y-6">
        <ErrorBanner message={error} onRetry={loadData} />

        {/* Add Resource + Allocate / Transfer Forms */}
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreate} className="resq-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add New Inventory Item
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                className="resq-input"
                placeholder="Resource name"
                value={newRes.name}
                onChange={(e) => setNewRes((f) => ({ ...f, name: e.target.value }))}
              />
              <select
                className="resq-input"
                value={newRes.category}
                onChange={(e) => setNewRes((f) => ({ ...f, category: e.target.value }))}
              >
                {RESOURCE_CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                min={1}
                required
                className="resq-input"
                placeholder="Qty"
                value={newRes.totalQuantity}
                onChange={(e) => setNewRes((f) => ({ ...f, totalQuantity: Number(e.target.value) }))}
              />
              <input
                required
                className="resq-input"
                placeholder="Unit (kits/cans)"
                value={newRes.unit}
                onChange={(e) => setNewRes((f) => ({ ...f, unit: e.target.value }))}
              />
              <input
                type="number"
                min={0}
                className="resq-input"
                placeholder="Low-stock threshold"
                value={newRes.reorderThreshold}
                onChange={(e) => setNewRes((f) => ({ ...f, reorderThreshold: Number(e.target.value) }))}
              />
            </div>
            <input
              className="resq-input"
              placeholder="Storage location / Depot name"
              value={newRes.storageLocationName}
              onChange={(e) => setNewRes((f) => ({ ...f, storageLocationName: e.target.value }))}
            />
            <button type="submit" className="resq-btn-primary text-xs">
              Add Resource
            </button>
          </form>

          <form onSubmit={handleAllocate} className="resq-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ArrowRightLeft className="w-4 h-4" /> Allocate to Mission / Distribute / Transfer
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <select
                required
                className="resq-input"
                value={allocForm.resourceId}
                onChange={(e) => setAllocForm((f) => ({ ...f, resourceId: e.target.value }))}
              >
                <option value="">Select Resource...</option>
                {resources.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name} ({r.availableQuantity} {r.unit} free)
                  </option>
                ))}
              </select>
              <select
                className="resq-input"
                value={allocForm.type}
                onChange={(e) => setAllocForm((f) => ({ ...f, type: e.target.value }))}
              >
                <option value="mission_allocation">Allocate to Mission</option>
                <option value="camp_transfer">Transfer to Relief Camp</option>
                <option value="distribution">Direct Citizen Distribution</option>
              </select>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                required
                className="resq-input"
                placeholder="Quantity"
                value={allocForm.quantity}
                onChange={(e) => setAllocForm((f) => ({ ...f, quantity: e.target.value }))}
              />
              {allocForm.type === 'mission_allocation' ? (
                <select
                  className="resq-input"
                  value={allocForm.incidentId}
                  onChange={(e) => setAllocForm((f) => ({ ...f, incidentId: e.target.value }))}
                >
                  <option value="">Optional: Link Incident</option>
                  {incidents.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.emergencyId} — {i.title.slice(0, 32)}
                    </option>
                  ))}
                </select>
              ) : allocForm.type === 'camp_transfer' ? (
                <select
                  required
                  className="resq-input"
                  value={allocForm.targetShelterId}
                  onChange={(e) => setAllocForm((f) => ({ ...f, targetShelterId: e.target.value }))}
                >
                  <option value="">Select Target Relief Camp...</option>
                  {shelters.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              ) : (
                <div className="text-xs text-slate-500 flex items-center">Logged as direct relief distribution</div>
              )}
            </div>
            <input
              className="resq-input"
              placeholder="Dispatch / transfer notes"
              value={allocForm.notes}
              onChange={(e) => setAllocForm((f) => ({ ...f, notes: e.target.value }))}
            />
            <button type="submit" className="resq-btn-primary text-xs">
              Execute Inventory Transaction
            </button>
          </form>
        </div>

        {/* Inventory Table */}
        {loading ? (
          <PageLoader />
        ) : (
          <div className="resq-card overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
              Current Resource Stock ({resources.length} items)
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Code / Item</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Location</th>
                  <th className="px-4 py-2.5">Available / Total</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resources.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[11px] text-slate-500 block">{r.resourceCode}</span>
                      <span className="font-semibold text-slate-900">{r.name}</span>
                    </td>
                    <td className="px-4 py-3">{formatLabel(r.category)}</td>
                    <td className="px-4 py-3 text-slate-600">{r.storageLocationName}</td>
                    <td className="px-4 py-3 font-mono font-semibold">
                      {r.availableQuantity} / {r.totalQuantity} {r.unit}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          r.status === 'out_of_stock'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : r.status === 'low_stock'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {formatLabel(r.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleRestock(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 font-medium"
                      >
                        <PackagePlus className="w-3.5 h-3.5" /> Restock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Usage & Transfer History */}
        <div className="resq-card overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
            Recent Allocation & Transfer Ledger
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Resource</th>
                <th className="px-4 py-2">Qty</th>
                <th className="px-4 py-2">Details / Notes</th>
                <th className="px-4 py-2">By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allocations.map((a) => (
                <tr key={a._id}>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTime(a.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{formatLabel(a.type)}</td>
                  <td className="px-4 py-2.5">{a.resourceId?.name}</td>
                  <td className="px-4 py-2.5 font-mono font-semibold">
                    {a.quantity} {a.resourceId?.unit}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {a.incidentId ? `Incident ${a.incidentId.emergencyId} · ` : ''}
                    {a.targetShelterId ? `To ${a.targetShelterId.name} · ` : ''}
                    {a.notes || '—'}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{a.allocatedBy?.fullName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
