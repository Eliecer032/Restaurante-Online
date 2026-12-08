import { Store, Truck, Utensils, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { CartItem, Order, RestaurantSettings } from '../types/models';
import { formatMoney } from '../utils/whatsapp';

interface CheckoutModalProps {
  open: boolean;
  cartItems: CartItem[];
  settings: RestaurantSettings;
  orders?: Order[];
  onClose: () => void;
  onSubmitOrder: (payload: {
    customer: string;
    phone: string;
    deliveryType: 'domicilio' | 'recoger' | 'mesa';
    tableNumber?: number | null;
    address: string;
    paymentMethod: string;
    notes: string;
  }) => Promise<void>;
}

export function CheckoutModal({
  open,
  cartItems,
  settings,
  orders = [],
  onClose,
  onSubmitOrder
}: CheckoutModalProps) {
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<'domicilio' | 'recoger' | 'mesa'>('domicilio');
  const [tableNumber, setTableNumber] = useState<number | null>(null);
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    settings.payments[0] || 'Efectivo'
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const occupiedTablesMap = useMemo(() => {
    const map = new Map<number, Order>();
    const sorted = [...orders].sort((a, b) => b.createdAt - a.createdAt);
    for (const order of sorted) {
      if (
        order.deliveryType === 'mesa' &&
        order.tableNumber &&
        order.tableNumber > 0 &&
        order.status !== 'ENTREGADO' &&
        order.status !== 'CANCELADO' &&
        !map.has(order.tableNumber)
      ) {
        map.set(order.tableNumber, order);
      }
    }
    return map;
  }, [orders]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tableCount = Math.max(0, Math.floor(settings.tableCount || 0));
  const tableNumbers = Array.from({ length: tableCount }, (_, idx) => idx + 1);
  const selectedActiveOrder = tableNumber ? occupiedTablesMap.get(tableNumber) : undefined;
  const subtotal = cartItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const effectiveDelivery = deliveryType === 'domicilio' ? settings.deliveryCost : 0;
  const total = subtotal + effectiveDelivery;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (customer.trim().length < 3) {
      setError('Por favor ingresa tu nombre completo');
      return;
    }
    if (phone.replace(/[^0-9]/g, '').length < 7) {
      setError('Por favor ingresa un número de teléfono válido');
      return;
    }
    if (deliveryType === 'domicilio' && address.trim().length < 5) {
      setError('Por favor ingresa tu dirección de entrega');
      return;
    }
    if (deliveryType === 'mesa' && (!tableNumber || tableNumber < 1 || tableNumber > tableCount)) {
      setError('Por favor selecciona el número de mesa');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmitOrder({
        customer: customer.trim(),
        phone: phone.trim(),
        deliveryType,
        tableNumber: deliveryType === 'mesa' ? tableNumber : null,
        address: address.trim(),
        paymentMethod,
        notes: notes.trim()
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar el pedido. Verifica tu conexión e inténtalo de nuevo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Finalizar Pedido</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="checkout-name">Nombre completo *</label>
            <input
              id="checkout-name"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Ej. Ana Pérez"
            />
          </div>

          <div className="field">
            <label htmlFor="checkout-phone">Teléfono de contacto *</label>
            <input
              id="checkout-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="300 123 4567"
            />
          </div>

          <div className="field">
            <label>Método de entrega</label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: tableCount > 0 ? 'repeat(3, 1fr)' : '1fr 1fr',
                gap: '8px'
              }}
            >
              <button
                type="button"
                className={`btn ${deliveryType === 'domicilio' ? 'btn-emerald' : 'btn-ghost'}`}
                onClick={() => {
                  setDeliveryType('domicilio');
                  setError(null);
                }}
              >
                <Truck size={15} />
                Domicilio
              </button>
              <button
                type="button"
                className={`btn ${deliveryType === 'recoger' ? 'btn-emerald' : 'btn-ghost'}`}
                onClick={() => {
                  setDeliveryType('recoger');
                  setError(null);
                }}
              >
                <Store size={15} />
                Recoger
              </button>
              {tableCount > 0 && (
                <button
                  type="button"
                  className={`btn ${deliveryType === 'mesa' ? 'btn-emerald' : 'btn-ghost'}`}
                  onClick={() => {
                    setDeliveryType('mesa');
                    setError(null);
                  }}
                >
                  <Utensils size={15} />
                  En mesa
                </button>
              )}
            </div>
          </div>

          {deliveryType === 'mesa' && tableCount > 0 && (
            <div className="field">
              <div className="table-selector-header">
                <label>Selecciona tu mesa (1 - {tableCount}) *</label>
                {occupiedTablesMap.size > 0 && (
                  <div className="table-legend" aria-label="Estado de mesas">
                    <span className="table-legend-item">
                      <span className="table-legend-dot is-free" aria-hidden="true" />
                      Disponible
                    </span>
                    <span className="table-legend-item">
                      <span className="table-legend-dot is-occupied" aria-hidden="true" />
                      Pedido en curso
                    </span>
                  </div>
                )}
              </div>
              <div className="table-grid-selector" role="group" aria-label="Número de mesa">
                {tableNumbers.map((num) => {
                  const activeOrder = occupiedTablesMap.get(num);
                  const isOccupied = Boolean(activeOrder);
                  const isSelected = tableNumber === num;

                  return (
                    <button
                      key={num}
                      type="button"
                      className={`table-pill-btn ${isSelected ? 'is-selected' : ''} ${
                        isOccupied ? 'is-occupied' : ''
                      }`}
                      aria-label={
                        activeOrder
                          ? `Mesa #${num}, Pedido en curso #${activeOrder.code}`
                          : `Mesa #${num}, Disponible`
                      }
                      onClick={() => {
                        setTableNumber(num);
                        setError(null);
                      }}
                    >
                      <span className="table-pill-top">
                        <span>Mesa #{num}</span>
                        {isOccupied && (
                          <span className="table-occupied-dot" aria-hidden="true" />
                        )}
                      </span>
                      {activeOrder ? (
                        <span className="table-occupied-info">
                          <span className="table-occupied-badge">Pedido en curso</span>
                          <span className="table-occupied-code">#{activeOrder.code}</span>
                        </span>
                      ) : (
                        <span className="table-available-hint">Disponible</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {selectedActiveOrder && (
                <div className="table-occupied-notice" role="status">
                  La <strong>Mesa #{selectedActiveOrder.tableNumber}</strong> tiene un{' '}
                  <strong>Pedido en curso (#{selectedActiveOrder.code})</strong>. Si deseas agregar
                  más platos a esta mesa, puedes continuar.
                </div>
              )}
            </div>
          )}

          {deliveryType === 'domicilio' && (
            <div className="field">
              <label htmlFor="checkout-address">Dirección de entrega *</label>
              <input
                id="checkout-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle 00 #00-00, barrio, apto"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="checkout-payment">Método de pago</label>
            <select
              id="checkout-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {settings.payments.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="checkout-notes">Observaciones (opcional)</label>
            <textarea
              id="checkout-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sin cebolla, salsa aparte..."
            />
          </div>

          {error && (
            <div style={{ color: '#c0392b', fontSize: '0.84rem', fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div
            style={{
              background: '#fff7ef',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.86rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#6d5c50' }}>Subtotal</span>
              <span>{formatMoney(subtotal, settings.currency)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ color: '#6d5c50' }}>Domicilio</span>
              <span>{formatMoney(effectiveDelivery, settings.currency)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '8px',
                paddingTop: '8px',
                borderTop: '1px solid #f2dfd0',
                fontWeight: 700,
                fontSize: '1rem'
              }}
            >
              <span>Total estimado</span>
              <span className="font-serif" style={{ color: '#ea580c' }}>
                {formatMoney(total, settings.currency)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-gold" disabled={submitting}>
              {submitting ? 'Enviando...' : 'Enviar por WhatsApp'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
