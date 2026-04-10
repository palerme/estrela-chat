import ReactMarkdown from 'react-markdown';
import { useState, useEffect } from 'react';
import { Download, Copy, Check, Volume2, Square } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import * as XLSX from 'xlsx';

const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#0088FE', '#00C49F', '#FFBB28'];

export default function MessageRenderer({ content }) {
  const [isCopied, setIsCopied] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const synth = window.speechSynthesis;

  let text = content;
  let chartData = null;
  let excelData = null;

  // Extrair Gráfico
  const chartMatch = text.match(/```json_chart\n([\s\S]*?)```/);
  if (chartMatch) {
    try {
      chartData = JSON.parse(chartMatch[1]);
      text = text.replace(chartMatch[0], '');
    } catch (e) {
      console.error('Erro ao fazer parse do json_chart', e);
    }
  }

  // Extrair Excel
  const excelMatch = text.match(/```json_excel\n([\s\S]*?)```/);
  if (excelMatch) {
    try {
      excelData = JSON.parse(excelMatch[1]);
      text = text.replace(excelMatch[0], '');
    } catch (e) {
      console.error('Erro ao fazer parse do json_excel', e);
    }
  }

  useEffect(() => {
    return () => {
      if (isPlaying) {
        synth.cancel();
      }
    };
  }, [isPlaying, synth]);

  const handleCopy = () => {
    navigator.clipboard.writeText(text.trim());
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSpeech = () => {
    if (isPlaying) {
      synth.cancel();
      setIsPlaying(false);
    } else {
      synth.cancel();
      const cleanText = text.replace(/[*_#]/g, '').trim();
      if (!cleanText) return;
      
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'pt-BR';
      utterance.rate = 1.05;

      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);

      const voices = synth.getVoices();
      const ptVoice = voices.find(v => v.lang.includes('pt-BR') && (v.name.includes('Luciana') || v.name.includes('Maria') || v.name.includes('Francisca'))) 
                      || voices.find(v => v.lang.includes('pt-BR'))
                      || voices[0];
      if (ptVoice) utterance.voice = ptVoice;

      synth.speak(utterance);
      setIsPlaying(true);
    }
  };

  const handleDownloadExcel = () => {
    if (!excelData || excelData.length === 0) return;
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Dados');
    XLSX.writeFile(workbook, 'exportacao_estrela.xlsx');
  };

  const renderChart = () => {
    if (!chartData || !chartData.data) return null;

    const { type, data, title } = chartData;

    return (
      <div style={{ width: '100%', height: 300, marginTop: '1rem', padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: '8px' }}>
        {title && <h4 style={{ marginBottom: '1rem', textAlign: 'center', color: 'var(--text-primary)' }}>{title}</h4>}
        <ResponsiveContainer width="100%" height="100%">
          {type === 'line' ? (
            <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="name" stroke="var(--text-secondary)" />
              <YAxis stroke="var(--text-secondary)" />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              />
              <Legend />
              <Line type="monotone" dataKey="value" stroke="var(--primary-color)" strokeWidth={2} />
            </LineChart>
          ) : type === 'pie' ? (
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              />
              <Legend />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="name" stroke="var(--text-secondary)" />
              <YAxis stroke="var(--text-secondary)" />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-primary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              />
              <Legend />
              <Bar dataKey="value" fill="var(--primary-color)" radius={[4, 4, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    );
  };

  const btnStyle = {
    display: 'flex',
    alignItems: 'center',
    background: 'transparent',
    border: 'none',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: '4px',
    transition: 'all 0.2s',
  };

  return (
    <div className="message-parsed-content" style={{ position: 'relative' }}>
      <div className="markdown-body">
        <ReactMarkdown>{text.trim()}</ReactMarkdown>
      </div>

      <div style={{ display: 'flex', gap: '1rem', marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)', opacity: 0.8 }}>
        <button onClick={handleCopy} title="Copiar texto" style={btnStyle} className="hover:bg-[rgba(255,255,255,0.1)]">
          {isCopied ? <Check size={16} color="#10b981" /> : <Copy size={16} />} 
          <span style={{ fontSize: '0.8rem', marginLeft: '6px' }}>{isCopied ? 'Copiado!' : 'Copiar'}</span>
        </button>

        <button onClick={handleSpeech} title={isPlaying ? "Parar leitura" : "Ouvir em voz alta"} style={btnStyle} className="hover:bg-[rgba(255,255,255,0.1)]">
          {isPlaying ? <Square size={16} color="#ef4444" /> : <Volume2 size={16} />}
          <span style={{ fontSize: '0.8rem', marginLeft: '6px' }}>{isPlaying ? 'Parar' : 'Ouvir'}</span>
        </button>
      </div>

      {chartData && renderChart()}
      {excelData && (
        <button
          onClick={handleDownloadExcel}
          style={{
            marginTop: '1rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            backgroundColor: '#107c41',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
            transition: 'opacity 0.2s',
          }}
          onMouseOver={(e) => e.target.style.opacity = 0.9}
          onMouseOut={(e) => e.target.style.opacity = 1}
        >
          <Download size={18} /> Baixar Planilha Excel
        </button>
      )}
    </div>
  );
}
