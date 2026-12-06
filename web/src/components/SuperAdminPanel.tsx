import { KeyRound, Save, ShieldCheck, Store } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { fetchSuperAdminPin, saveSuperAdminPin } from '../services/firestoreService';
import type { RestaurantProfile } from '../types/models';
import { AdminRestaurantsPanel } from './AdminRestaurantsPanel';

interface SuperAdminPanelProps {
  restaurants: RestaurantProfile[];
  onPreviewStorefront: (restaurantId: string) => void;
  onManageRestaurant?: (restaurantId: string) => void;
  onOpenAdminPanel?: () => void;
  onNotify: (msg: string) => void;
  onExit: () => void;
}

type SuperAdminTab = 'restaurants' | 'security';

export function SuperAdminPanel({
  restaurants,
  onPreviewStorefront,
  onManageRestaurant,
  onOpenAdminPanel,
  onNotify,
  onExit
}: SuperAdminPanelProps) {
  const [tab, setTab] = useState<SuperAdminTab>('restaurants');
  const [currentMasterPin, setCurrentMasterPin] = useState('');
  const [newMasterPin, setNewMasterPin] = useState('');
  const [confirmMasterPin, setConfirmMasterPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    void fetchSuperAdminPin().then((pin) => setCurrentMasterPin(pin));
  }, []);

  const handleSaveMasterPin = async (e: FormEvent) => {
    e.preventDefault();
    const cleanNext = newMasterPin.trim();
    if (cleanNext.length < 4) {
      onNotify('La contraseña maestra debe tener al menos 4 caracteres');
      return;
    }
    if (cleanNext !== confirmMasterPin.trim()) {
      onNotify('Las contraseñas no coinciden');
      return;
    }
    setSavingPin(true);
    try {
      await saveSuperAdminPin(cleanNext);
      setCurrentMasterPin(cleanNext);
      setNewMasterPin('');
      setConfirmMasterPin('');
      onNotify('Contraseña maestra de Super Admin actualizada');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'No se pudo actualizar la contraseña'
      );
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <section className="section" data-testid="super-admin-panel">
      <div className="container">
        <div className="admin-panel-topbar">
          <div>
            <span className="eyebrow">Control de Plataforma</span>
            <h2>Super Administrador · Gestión de Restaurantes</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#6d5c50' }}>
              Crea cuentas independientes para cada restaurante y asigna sus contraseñas. Cada
              administrador ingresa por separado a su propio panel, ventas y publicaciones.
            </p>
          </div>

          <div className="admin-panel-topbar-actions">
            {onOpenAdminPanel && (
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                onClick={onOpenAdminPanel}
              >
                <Store size={14} />
                Ir al Panel de Gestión
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
              Volver a la web pública
            </button>
          </div>
        </div>

        <div className="admin-tabs">
          <button
            type="button"
            className={`chip ${tab === 'restaurants' ? 'active' : ''}`}
            onClick={() => setTab('restaurants')}
          >
            <Store size={14} style={{ marginRight: '6px', verticalAlign: 'text-bottom' }} />
            Restaurantes y Cuentas ({restaurants.length})
          </button>
          <button
            type="button"
            className={`chip ${tab === 'security' ? 'active' : ''}`}
            onClick={() => setTab('security')}
          >
            <ShieldCheck
              size={14}
              style={{ marginRight: '6px', verticalAlign: 'text-bottom' }}
            />
            Seguridad Super Admin
          </button>
        </div>

        {tab === 'restaurants' && (
          <AdminRestaurantsPanel
            restaurants={restaurants}
            onPreviewStorefront={onPreviewStorefront}
            onManageRestaurant={onManageRestaurant}
            onNotify={onNotify}
          />
        )}

        {tab === 'security' && (
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <KeyRound size={19} color="#ea580c" />
              <h3 style={{ margin: 0 }}>Contraseña maestra de la plataforma</h3>
            </div>
            <p style={{ fontSize: '0.84rem', color: '#6d5c50', marginTop: 0 }}>
              Esta contraseña maestra te permite entrar como Super Administrador para crear nuevos
              restaurantes y administrar sus credenciales. Clave actual:{' '}
              <code className="multi-pin-code">{currentMasterPin || '9999'}</code>
            </p>

            <form className="form-grid" onSubmit={handleSaveMasterPin}>
              <div className="field">
                <label htmlFor="super-admin-new-pin">Nueva contraseña maestra *</label>
                <input
                  id="super-admin-new-pin"
                  type="password"
                  value={newMasterPin}
                  onChange={(e) => setNewMasterPin(e.target.value)}
                  placeholder="Mínimo 4 caracteres"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="super-admin-confirm-pin">Confirmar contraseña *</label>
                <input
                  id="super-admin-confirm-pin"
                  type="password"
                  value={confirmMasterPin}
                  onChange={(e) => setConfirmMasterPin(e.target.value)}
                  placeholder="Repite la nueva contraseña"
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-gold" disabled={savingPin}>
                  <Save size={15} />
                  <span>{savingPin ? 'Guardando...' : 'Guardar contraseña maestra'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
