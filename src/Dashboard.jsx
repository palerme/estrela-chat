import { useState, useEffect, useCallback } from 'react';
import {
  DollarSign, ShoppingCart, TrendingUp, Package,
  Users, Link2, Home, RefreshCw, Star, BarChart3
} from 'lucide-react';
import {
  PieChart, Pie, Cell, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import './Dashboard.css';

const API_URL = import.meta.env.VITE_CHAT_API_URL;

const CHART_COLORS = [
  '#eab308', '#8b5cf6', '#10b981', '#3b82f6',
  '#ef4444', '#f97316', '#06b6d4', '#ec4899',
  '#84cc16', '#a855f7', '#14b8a6', '#f43f5e',
];

const PERIODOS = [
  { key: 'hoje', label: 'Hoje' },
  { key: 'ontem', label: 'Ontem' },
  { key: 'semana', label: 'Semana' },
  { key: 'mes', label: 'Mês' },
  { key: 'ano', label: 'Ano' },
];

const ESPECIE_MAP = {
  1: 'Dinheiro',
  110: 'Crédito',
  120: 'Débito',
  130: 'Vale',
  140: 'Cheque',
  150: 'Fidelidade',
  160: 'Integração',
  170: 'Boleto',
  200: 'Crediário',
  210: 'Depósito',
  220: 'Transferência',
  230: 'PIX',
};

function formatCurrency(val) {
  if (val == null) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val));
}

function formatNumber(val) {
  if (val == null) return '0';
  return new Intl.NumberFormat('pt-BR').format(Number(val));
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <div className="label">{label || payload[0]?.name}</div>
      {payload.map((p, i) => (
        <div className="value" key={i} style={{ color: p.color }}>
          {p.name}: {formatCurrency(p.value)}
        </div>
      ))}
    </div>
  );
}

export default function Dashboard({ token, userData }) {
  const [periodo, setPeriodo] = useState('mes');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const empresaId = userData?.empresaSelecionadaId || userData?.empresas?.[0]?.id || '';

  const fetchDashboard = useCallback(async () => {
    if (!API_URL || !empresaId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/chat/dashboard?empresaId=${empresaId}&periodo=${periodo}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Erro ao carregar dashboard');
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error('Dashboard error:', err);
      setError(err.message || 'Erro ao carregar dashboard');
    } finally {
      setLoading(false);
    }
  }, [token, empresaId, periodo]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Build recebimentos data for pie chart
  const buildRecebimentosChart = () => {
    if (!data?.recebimentos || !Array.isArray(data.recebimentos)) return [];
    return data.recebimentos
      .filter(r => Number(r.total) > 0)
      .map(r => ({
        name: ESPECIE_MAP[r.especie] || `Espécie ${r.especie}`,
        value: Number(r.total),
      }))
      .sort((a, b) => b.value - a.value);
  };

  // Build modalidades data for pie chart
  const buildModalidadesChart = () => {
    if (!data?.modalidades || !Array.isArray(data.modalidades)) return [];
    return data.modalidades
      .filter(m => Number(m.total) > 0)
      .map(m => ({
        name: m.nome,
        value: Number(m.total),
      }))
      .sort((a, b) => b.value - a.value);
  };

  // Build top items for bar chart
  const buildTopItensChart = () => {
    if (!data?.topItens || !Array.isArray(data.topItens)) return [];
    return data.topItens.slice(0, 10).map(item => ({
      name: item.itemnome?.length > 20 ? item.itemnome.substring(0, 20) + '…' : item.itemnome,
      fullName: item.itemnome,
      value: Number(item.total),
      quantidade: Number(item.quantidade),
    }));
  };

  // Build registros counters
  const buildRegistros = () => {
    const reg = { itens: 0, clientes: 0, integracoes: 0, estabelecimentos: 0 };
    if (data?.registros && Array.isArray(data.registros)) {
      data.registros.forEach(r => {
        switch (r.classe) {
          case 'itens': reg.itens = Number(r.quantidade); break;
          case 'clientes': reg.clientes = Number(r.quantidade); break;
          case 'integrações': reg.integracoes = Number(r.quantidade); break;
          case 'estabelecimentos': reg.estabelecimentos = Number(r.quantidade); break;
        }
      });
    }
    return reg;
  };

  const vendas = data?.vendas;
  const totalFaturado = Number(vendas?.totalValor || 0);
  const totalQtd = Number(vendas?.totalQuantidade || 0);
  const ticketMedio = totalQtd > 0 ? totalFaturado / totalQtd : 0;
  const estornos = Number(vendas?.estornoValor || 0);
  const registros = buildRegistros();
  const recebimentosChart = buildRecebimentosChart();
  const modalidadesChart = buildModalidadesChart();
  const topItensChart = buildTopItensChart();

  if (!API_URL) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-empty">
          <Star size={48} />
          <h3>Backend não configurado</h3>
          <p>Configure VITE_CHAT_API_URL no .env para ativar o dashboard.</p>
        </div>
      </div>
    );
  }

  if (!empresaId) {
    return (
      <div className="dashboard-container">
        <div className="dashboard-empty">
          <Star size={48} />
          <h3>Nenhuma empresa disponível</h3>
          <p>Seu usuário não possui empresas vinculadas.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Period Selector */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="period-selector">
          {PERIODOS.map(p => (
            <button
              key={p.key}
              className={`period-btn ${periodo === p.key ? 'active' : ''}`}
              onClick={() => setPeriodo(p.key)}
              disabled={loading}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          className="period-btn"
          onClick={fetchDashboard}
          disabled={loading}
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      {error && (
        <div style={{ color: 'var(--error-color)', fontSize: '0.9rem', padding: '0.75rem', background: 'rgba(239,68,68,0.1)', borderRadius: '0.5rem', border: '1px solid rgba(239,68,68,0.2)' }}>
          {error}
        </div>
      )}

      {loading ? (
        <>
          <div className="dashboard-grid">
            {[1, 2, 3, 4].map(i => <div key={i} className="skeleton skeleton-card" />)}
          </div>
          <div className="dashboard-grid-2">
            {[1, 2].map(i => <div key={i} className="skeleton skeleton-chart" />)}
          </div>
        </>
      ) : (
        <>
          {/* Main Stat Cards */}
          <div className="dashboard-grid">
            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-label">Total Faturado</span>
                <div className="stat-card-icon" style={{ background: 'rgba(234, 179, 8, 0.15)' }}>
                  <DollarSign size={20} color="#eab308" />
                </div>
              </div>
              <div className="stat-card-value">{formatCurrency(totalFaturado)}</div>
              {estornos > 0 && (
                <div className="stat-card-sub" style={{ color: '#ef4444' }}>
                  Estornos: {formatCurrency(estornos)}
                </div>
              )}
            </div>

            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-label">Vendas</span>
                <div className="stat-card-icon" style={{ background: 'rgba(59, 130, 246, 0.15)' }}>
                  <ShoppingCart size={20} color="#3b82f6" />
                </div>
              </div>
              <div className="stat-card-value">{formatNumber(totalQtd)}</div>
              <div className="stat-card-sub">
                {Number(vendas?.totalPessoas || 0) > 0 && Number(vendas?.totalPessoas) !== totalQtd
                  ? `${formatNumber(vendas.totalPessoas)} clientes atendidos`
                  : 'No período'}
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-label">Ticket Médio</span>
                <div className="stat-card-icon" style={{ background: 'rgba(16, 185, 129, 0.15)' }}>
                  <TrendingUp size={20} color="#10b981" />
                </div>
              </div>
              <div className="stat-card-value">{formatCurrency(ticketMedio)}</div>
              <div className="stat-card-sub">Por venda</div>
            </div>

            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-label">Meta</span>
                <div className="stat-card-icon" style={{ background: Number(vendas?.metaTotal || 0) > 0 && totalFaturado >= Number(vendas.metaTotal) ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)' }}>
                  <Star size={20} color={Number(vendas?.metaTotal || 0) > 0 && totalFaturado >= Number(vendas.metaTotal) ? '#10b981' : '#ef4444'} />
                </div>
              </div>
              <div className="stat-card-value">
                {Number(vendas?.metaTotal || 0) > 0 ? formatCurrency(vendas.metaTotal) : '—'}
              </div>
              <div className="stat-card-sub" style={{ color: Number(vendas?.metaTotal || 0) > 0 && totalFaturado >= Number(vendas.metaTotal) ? '#10b981' : '#ef4444' }}>
                {Number(vendas?.metaTotal || 0) > 0
                  ? (totalFaturado >= Number(vendas.metaTotal) ? '✓ Meta atingida' : `Faltam ${formatCurrency(Number(vendas.metaTotal) - totalFaturado)}`)
                  : 'Sem meta definida'}
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="dashboard-grid-2">
            {/* Recebimentos Pie */}
            <div className="chart-card">
              <div className="chart-card-title">
                <DollarSign size={18} /> Recebimentos por Forma de Pagamento
              </div>
              {recebimentosChart.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={recebimentosChart}
                      dataKey="value"
                      nameKey="name"
                      cx="50%" cy="50%"
                      innerRadius={55}
                      outerRadius={100}
                      paddingAngle={3}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {recebimentosChart.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Sem dados de recebimentos
                </div>
              )}
            </div>

            {/* Modalidades Pie */}
            <div className="chart-card">
              <div className="chart-card-title">
                <BarChart3 size={18} /> Modalidades de Atendimento
              </div>
              {modalidadesChart.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={modalidadesChart}
                      dataKey="value"
                      nameKey="name"
                      cx="50%" cy="50%"
                      innerRadius={55}
                      outerRadius={100}
                      paddingAngle={3}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {modalidadesChart.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[(i + 4) % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Sem dados de modalidades
                </div>
              )}
            </div>
          </div>

          {/* Top Items */}
          {topItensChart.length > 0 && (
            <div className="chart-card">
              <div className="chart-card-title">
                <Package size={18} /> Top 10 — Itens com Maior Faturamento
              </div>
              <ResponsiveContainer width="100%" height={Math.max(300, topItensChart.length * 38)}>
                <BarChart
                  data={topItensChart}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" horizontal={false} />
                  <XAxis
                    type="number"
                    stroke="var(--text-secondary)"
                    tickFormatter={v => formatCurrency(v)}
                    fontSize={11}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="var(--text-secondary)"
                    width={160}
                    fontSize={12}
                    tick={{ fill: 'var(--text-secondary)' }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="custom-tooltip">
                          <div className="label">{d.fullName}</div>
                          <div className="value">Faturamento: {formatCurrency(d.value)}</div>
                          <div className="value">Quantidade: {formatNumber(d.quantidade)}</div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={28}>
                    {topItensChart.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} fillOpacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Counters */}
          <div className="counters-grid">
            <div className="counter-card">
              <div className="counter-icon" style={{ background: 'rgba(16,185,129,0.15)' }}>
                <Package size={18} color="#10b981" />
              </div>
              <div>
                <div className="counter-value">{formatNumber(registros.itens)}</div>
                <div className="counter-label">Produtos/Serviços</div>
              </div>
            </div>
            <div className="counter-card">
              <div className="counter-icon" style={{ background: 'rgba(234,179,8,0.15)' }}>
                <Users size={18} color="#eab308" />
              </div>
              <div>
                <div className="counter-value">{formatNumber(registros.clientes)}</div>
                <div className="counter-label">Clientes</div>
              </div>
            </div>
            <div className="counter-card">
              <div className="counter-icon" style={{ background: 'rgba(59,130,246,0.15)' }}>
                <Link2 size={18} color="#3b82f6" />
              </div>
              <div>
                <div className="counter-value">{formatNumber(registros.integracoes)}</div>
                <div className="counter-label">Integrações</div>
              </div>
            </div>
            <div className="counter-card">
              <div className="counter-icon" style={{ background: 'rgba(139,92,246,0.15)' }}>
                <Home size={18} color="#8b5cf6" />
              </div>
              <div>
                <div className="counter-value">{formatNumber(registros.estabelecimentos)}</div>
                <div className="counter-label">Estabelecimentos</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
