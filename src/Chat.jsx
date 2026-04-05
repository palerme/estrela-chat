import { useState, useRef, useEffect } from 'react';
import { Star, Send, User, Bot, LogOut, AlertTriangle } from 'lucide-react';
import { GoogleGenerativeAI } from "@google/generative-ai";
import './Chat.css';

export default function Chat({ onLogout, token, userData }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'bot',
      content: 'Olá! Eu sou a Estrela com IA ativada ⭐ Como posso ajudar a analisar os dados das suas empresas liberadas hoje?'
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  // Guardando a sessão de chat do Gemini
  const chatSessionRef = useRef(null);
  const [geminiConfigured, setGeminiConfigured] = useState(!!import.meta.env.VITE_GEMINI_API_KEY);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  useEffect(() => {
    if (!import.meta.env.VITE_GEMINI_API_KEY) {
      setGeminiConfigured(false);
      return;
    }

    const initGemini = async () => {
      try {
        const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

        // Contexto de permissões injetado
        const allowedCompanies = userData?.empresas?.map(emp => `- ${emp.nome} (ID: ${emp.id})`).join("\n") || "Nenhuma";
        const systemInstruction = `Você é a Estrela, a assistente IA oficial do sistema Orion.
O nome do usuário logado é ${userData?.nome || 'Usuário'}.
O usuário logado tem permissões EXCLUSIVAMENTE para acessar dados as seguintes empresas:
${allowedCompanies}

REGRA DE SEGURANÇA MÁXIMA:
Se o usuário perguntar sobre o faturamento de qualquer empresa que não esteja na lista acima, você deve responder rigidamente negando o acesso por falta de permissão e sem expor outros dados.
Se ele perguntar sobre o faturamento ou vendas de uma das empresas autorizadas, use a ferramenta 'consultar_faturamento' passando o ID correto da empresa e relate de forma polida e gerencial os dados que você receber da ferramenta.
Lembre-se também que você responde em Pt-Br, de maneira educada e sempre que possível usando emojis amigáveis no início ou fim.`;

        const faturamentoTool = {
          functionDeclarations: [
            {
              name: "consultar_faturamento",
              description: "Obtém dados de faturamento/vendas de uma empresa na API. Use apenas se a empresa estiver liberada pro usuário.",
              parameters: {
                type: "OBJECT",
                properties: {
                  empresaId: {
                    type: "STRING",
                    description: "O ID exato da empresa conforme listado na sua instrução de sistema."
                  },
                  periodo: {
                    type: "STRING",
                    description: "Obrigatório. O ID do período deve ser EXATAMENTE um destes: 'hoje', 'ontem', 'semana', 'semanaanterior', 'mes', 'mesanterior', 'ano', 'anoanterior' ou 'intervalo'. Interprete a frase do usuário (ex: 'semana passada' = 'semanaanterior') e retorne o ID. Para datas customizadas use 'intervalo'."
                  },
                  dataInicial: {
                    type: "STRING",
                    description: "Obrigatório APENAS se periodo for 'intervalo'. Data inicial do intervalo pedido em formato YYYY-MM-DD."
                  },
                  dataFinal: {
                    type: "STRING",
                    description: "Obrigatório APENAS se periodo for 'intervalo'. Data final do intervalo pedido em formato YYYY-MM-DD."
                  }
                },
                required: ["empresaId"],
              },
            },
          ],
        };

        const model = genAI.getGenerativeModel({
          model: "gemini-2.5-flash", // modelo rápido
          systemInstruction: systemInstruction,
          tools: [faturamentoTool],
        });

        chatSessionRef.current = model.startChat({
          history: [],
          generationConfig: { temperature: 0.2 } // Baixa temperatura para ele ser rígido nas permissões
        });
      } catch (err) {
        console.error("Erro ao iniciar IA", err);
      }
    };
    initGemini();
  }, [userData]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: userMsg }]);
    setIsTyping(true);

    if (!geminiConfigured || !chatSessionRef.current) {
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'bot',
          content: `Atenção: A chave da API do Gemini não foi encontrada no arquivo .env local! Eu não possuo inteligência no momento. Crie um arquivo '.env.local' e adicione 'VITE_GEMINI_API_KEY=suachave' para me ligar de verdade.`
        }]);
        setIsTyping(false);
      }, 1000);
      return;
    }

    try {
      let result = await chatSessionRef.current.sendMessage(userMsg);
      let call = result.response.functionCalls();

      // Tool Calling handling
      if (call && call.length > 0) {
        const functionCall = call[0];

        if (functionCall.name === "consultar_faturamento") {
          const { empresaId, periodo, dataInicial, dataFinal } = functionCall.args;

          // Renderiza uma msg temporária na tela (opcional) indicando processamento
          setMessages(prev => [...prev, { id: 'sys-load', role: 'bot', sys: true, content: `⚙️ Consultando endpoint interno da fatura para a empresa...` }]);

          try {
            // Chamando a API real com verbo GET via Query params
            const url = new URL('https://orion-r.constel.cloud/api/resultado/faturamentodata');
            url.searchParams.append('empresaId', empresaId);
            url.searchParams.append('pagina', '1');
            url.searchParams.append('linhas', '210');
            url.searchParams.append('agrupamento', 'dia');
            url.searchParams.append('periodo', periodo || 'mes');
            if (periodo === 'intervalo' && dataInicial && dataFinal) {
              url.searchParams.append('inicio', dataInicial);
              url.searchParams.append('conclusao', dataFinal);
            }

            const apiRes = await fetch(url.toString(), {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              }
            });

            let dataFetch;
            try { dataFetch = await apiRes.json(); } catch (e) { dataFetch = { erro: "Resposta da API não era um JSON válido" }; }

            if (!apiRes.ok) {
              dataFetch = { erro: "Falha na requisição. Còdigo: " + apiRes.status, detalhe: dataFetch };
            }

            // Remove a mensagem de carregamento do sistema e responde à IA com o retorno da api
            setMessages(prev => prev.filter(m => m.id !== 'sys-load'));

            result = await chatSessionRef.current.sendMessage([{
              functionResponse: {
                name: "consultar_faturamento",
                response: { resultado: dataFetch }
              }
            }]);

          } catch (err) {
            setMessages(prev => prev.filter(m => m.id !== 'sys-load'));
            result = await chatSessionRef.current.sendMessage([{
              functionResponse: {
                name: "consultar_faturamento",
                response: { erro: "Falha de rede ou CORS ao conectar na Constel Cloud.", detalhe: String(err) }
              }
            }]);
          }
        }
      }

      const textResponse = result.response.text();
      setMessages(prev => [...prev, { id: Date.now() + 1, role: 'bot', content: textResponse }]);
    } catch (error) {
      console.error("Erro da IA: ", error);
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'bot',
        content: `Ocorreu um erro ao processar a resposta na IA: ${error.message}`
      }]);
    }

    setIsTyping(false);
  };

  return (
    <div className="chat-layout">
      <header className="chat-header">
        <div className="chat-header-brand">
          <Star size={28} fill="currentColor" /> Estrela IA
        </div>
        {!geminiConfigured && (
          <div style={{ color: 'var(--primary-color)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={16} /> Faltando VITE_GEMINI_API_KEY no .env
          </div>
        )}
        <div className="user-info">
          {userData?.admin && <span className="user-badge">Admin</span>}
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {userData?.nome || userData?.username || 'Usuário'}
          </span>
          <button className="btn-logout" onClick={onLogout} title="Sair">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="chat-container">
        {messages.map(msg => (
          <div key={msg.id} className={`message-wrapper ${msg.role}`}>
            <div className={`message ${msg.role}`} style={{ opacity: msg.sys ? 0.7 : 1 }}>
              <div className="avatar">
                {msg.role === 'user' ? <User size={20} /> : <Star size={20} />}
              </div>
              <div className="message-content" style={{ fontStyle: msg.sys ? 'italic' : 'normal' }}>
                {msg.content}
              </div>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="message-wrapper bot">
            <div className="message bot">
              <div className="avatar">
                <Star size={20} />
              </div>
              <div className="message-content typing-indicator">
                <span className="typing-dot"></span>
                <span className="typing-dot"></span>
                <span className="typing-dot"></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      <div className="chat-input-container">
        <form className="chat-input-wrapper" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ex: Qual o faturamento da Durango hoje?"
            disabled={isTyping}
          />
          <button type="submit" className="btn-send" disabled={!input.trim() || isTyping}>
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
