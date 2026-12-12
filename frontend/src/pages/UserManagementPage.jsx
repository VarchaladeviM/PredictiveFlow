import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, UserCheck, UserX } from 'lucide-react';
import { userService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { formatDate } from '../utils/formatters';

const emptyUser = {
  name: '',
  email: '',
  password: '',
  role: 'Staff',
  department: 'Operations',
  phone: '',
  isActive: true,
};

const UserManagementPage = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyUser);
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userService.getAll({ search, role: roleFilter, page, limit: 15 });
      setUsers(res.data || []);
      setMeta(res.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyUser);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      department: u.department || 'Operations',
      phone: u.phone || '',
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await userService.update(editing._id, payload);
        toast.success('User account updated');
      } else {
        await userService.create(form);
        toast.success('User account created');
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u) => {
    try {
      await userService.toggleStatus(u._id);
      toast.success(`User ${u.isActive ? 'deactivated' : 'activated'}`);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await userService.remove(confirmDelete._id);
      toast.success('User deleted');
      setConfirmDelete(null);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.email}</div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (r) => (
        <span className={`badge ${r.role === 'Admin' ? 'badge-info' : r.role === 'Manager' ? 'badge-teal' : 'badge-neutral'}`}>
          {r.role}
        </span>
      ),
    },
    { key: 'department', label: 'Department' },
    {
      key: 'isActive',
      label: 'Account Status',
      render: (r) => <StatusBadge status={r.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'createdAt',
      label: 'Created',
      render: (r) => formatDate(r.createdAt),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => {
        const isSelf = r._id === currentUser?._id;
        return (
          <div className="table-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>
              <Pencil size={14} />
              Edit
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={isSelf}
              onClick={() => handleToggleStatus(r)}
            >
              {r.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
              {r.isActive ? 'Deactivate' : 'Activate'}
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={isSelf}
              onClick={() => setConfirmDelete(r)}
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>User &amp; Role Management</h1>
          <p>Administer platform accounts, assign RBAC roles (Admin, Manager, Staff), and control access.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Add User
        </button>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-group">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                className="form-control"
                placeholder="Search name, email, or department..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 170 }}
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Roles</option>
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Staff">Staff</option>
            </select>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={users}
          loading={loading}
          pagination={{ page, totalPages: meta.totalPages, total: meta.total, onPageChange: setPage }}
        />
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit User: ${editing.name}` : 'Create New User'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="user-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create User'}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSave} className="form-grid">
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address *</label>
            <input
              type="email"
              className="form-control"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">
              Password {editing ? '(leave blank to keep unchanged)' : '*'}
            </label>
            <input
              type="password"
              className="form-control"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editing}
              minLength={editing && !form.password ? undefined : 6}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Role *</label>
            <select
              className="form-control"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Staff">Staff</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <input
              type="text"
              className="form-control"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input
              type="text"
              className="form-control"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete User Account"
        message={`Are you sure you want to permanently delete "${confirmDelete?.name}" (${confirmDelete?.email})?`}
      />
    </div>
  );
};

export default UserManagementPage;
