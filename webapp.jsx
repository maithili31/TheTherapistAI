import React, { useState, useEffect, useRef } from 'react';
import { Send, Mic, StopCircle, Image as ImageIcon, Phone, MoreVertical, Volume2, Heart, Sparkles, MessageCircle, Trash2, Settings } from 'lucide-react';

// Fonts: Using free Google Fonts
const fontStyle = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap');
`;

const IraClone = () => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [userProfile, setUserProfile] = useState({
    name: 'Friend',
    messageCount: 0,
    daysActive: 0,
    mood: 'happy'
  });
  const [memories, setMemories] = useState([]);
  const [showProfile, setShowProfile] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // API Configuration
  const API_URL = 'http://localhost:3000/api';

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load initial data
  useEffect(() => {
    loadInitialData();
    setupSpeechRecognition();
  }, []);

  const loadInitialData = async () => {
    try {
      // Load conversation history
      const historyRes = await fetch(`${API_URL}/conversations`);
      const historyData = await historyRes.json();
      
      if (historyData.conversations && historyData.conversations.length > 0) {
        setMessages(historyData.conversations);
      } else {
        // Add welcome message if no history
        const welcomeMessage = {
          id: Date.now(),
          text: "Hey! 👋 I'm Ira, tumhara apna dost. You can talk to me about anything - your day, your feelings, whatever's on your mind. Main hamesha yahan hoon for you! 💜",
          sender: 'ira',
          timestamp: new Date().toISOString(),
          emotion: 'warm'
        };
        setMessages([welcomeMessage]);
      }

      // Load user profile
      const profileRes = await fetch(`${API_URL}/profile`);
      const profileData = await profileRes.json();
      if (profileData.profile) {
        setUserProfile(profileData.profile);
      }

      // Load memories
      const memoriesRes = await fetch(`${API_URL}/memories`);
      const memoriesData = await memoriesRes.json();
      if (memoriesData.memories) {
        setMemories(memoriesData.memories);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      // Show welcome message even if API fails
      const welcomeMessage = {
        id: Date.now(),
        text: "Hey! 👋 I'm Ira, tumhara apna dost. You can talk to me about anything - your day, your feelings, whatever's on your mind. Main hamesha yahan hoon for you! 💜",
        sender: 'ira',
        timestamp: new Date().toISOString(),
        emotion: 'warm'
      };
      setMessages([welcomeMessage]);
    }
  };

  const setupSpeechRecognition = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'hi-IN'; // Hindi

      recognitionRef.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInputText(transcript);
        setIsRecording(false);
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
        setError('Voice recognition failed. Please try typing instead.');
        setTimeout(() => setError(null), 3000);
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim()) return;

    const userMessage = {
      id: Date.now(),
      text: inputText,
      sender: 'user',
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsTyping(true);
    setError(null);

    try {
      // Send message to backend
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: inputText,
          conversationHistory: messages.slice(-5) // Last 5 messages for context
        })
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const data = await response.json();

      const iraMessage = {
        id: Date.now() + 1,
        text: data.response,
        sender: 'ira',
        timestamp: new Date().toISOString(),
        emotion: data.emotion || 'warm'
      };

      setMessages(prev => [...prev, iraMessage]);

      // Update profile
      setUserProfile(prev => ({
        ...prev,
        messageCount: prev.messageCount + 1
      }));

      // Update memories if any
      if (data.memories && data.memories.length > 0) {
        setMemories(prev => [...data.memories, ...prev].slice(0, 10));
      }

    } catch (error) {
      console.error('Error sending message:', error);
      setError('Sorry, I had trouble connecting. Please try again!');
      
      // Add error message
      const errorMessage = {
        id: Date.now() + 1,
        text: "Oops! I'm having trouble connecting right now. Can you try again? 🙏",
        sender: 'ira',
        timestamp: new Date().toISOString(),
        emotion: 'apologetic'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleVoiceRecord = () => {
    if (!recognitionRef.current) {
      setError('Voice recognition is not supported in your browser.');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (!isRecording) {
      setIsRecording(true);
      try {
        recognitionRef.current.start();
      } catch (error) {
        console.error('Error starting recognition:', error);
        setIsRecording(false);
      }
    } else {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleClearChat = async () => {
    if (window.confirm('Are you sure you want to clear all messages?')) {
      try {
        await fetch(`${API_URL}/conversations`, {
          method: 'DELETE'
        });
        setMessages([]);
        // Add welcome message
        const welcomeMessage = {
          id: Date.now(),
          text: "Fresh start! 😊 What's on your mind?",
          sender: 'ira',
          timestamp: new Date().toISOString(),
          emotion: 'warm'
        };
        setMessages([welcomeMessage]);
      } catch (error) {
        console.error('Error clearing chat:', error);
        setError('Failed to clear chat. Please try again.');
      }
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };

  const getEmotionEmoji = (emotion) => {
    const emojiMap = {
      warm: '💙',
      joyful: '😊',
      concerned: '🫂',
      understanding: '💭',
      gentle: '🌙',
      apologetic: '🙏',
      excited: '✨'
    };
    return emojiMap[emotion] || '💜';
  };

  return (
    <div className="h-screen w-full bg-gradient-to-br from-rose-50 via-purple-50 to-blue-50 flex items-center justify-center p-4 overflow-hidden">
      <style>{fontStyle}</style>
      <style>{`
        * {
          font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        
        .font-display {
          font-family: 'Cormorant Garamond', Georgia, serif;
        }
        
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes pulse-subtle {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.7;
          }
        }
        
        @keyframes slide-in-right {
          from {
            opacity: 0;
            transform: translateX(20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        
        @keyframes slide-in-left {
          from {
            opacity: 0;
            transform: translateX(-20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        
        .animate-fadeInUp {
          animation: fadeInUp 0.5s ease-out;
        }
        
        .animate-slideInRight {
          animation: slide-in-right 0.4s ease-out;
        }
        
        .animate-slideInLeft {
          animation: slide-in-left 0.4s ease-out;
        }
        
        .message-bubble {
          max-width: 75%;
          word-wrap: break-word;
        }
        
        .recording-pulse {
          animation: pulse-subtle 1.5s ease-in-out infinite;
        }
        
        .glass-effect {
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.3);
        }
        
        .gradient-text {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .chat-scroll::-webkit-scrollbar {
          width: 6px;
        }
        
        .chat-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        
        .chat-scroll::-webkit-scrollbar-thumb {
          background: rgba(139, 92, 246, 0.3);
          border-radius: 3px;
        }
        
        .chat-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(139, 92, 246, 0.5);
        }
        
        .hover-lift {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        
        .hover-lift:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
        }
      `}</style>

      {/* Main Chat Container */}
      <div className="w-full max-w-4xl h-full max-h-[900px] glass-effect rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-fadeInUp">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-violet-500 via-purple-500 to-pink-500 p-6 flex items-center justify-between relative overflow-hidden">
          <div className="absolute inset-0 bg-black opacity-5"></div>
          <div className="flex items-center gap-4 relative z-10">
            <div className="relative">
              <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center shadow-lg">
                <Sparkles className="text-purple-500" size={28} />
              </div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white"></div>
            </div>
            <div className="text-white">
              <h1 className="text-2xl font-display font-bold tracking-tight">Ira</h1>
              <p className="text-sm text-purple-100 flex items-center gap-2">
                <span className="inline-block w-2 h-2 bg-green-300 rounded-full recording-pulse"></span>
                Always here for you
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3 relative z-10">
            <button 
              onClick={handleClearChat}
              className="p-2 hover:bg-white/20 rounded-full transition-all duration-200 hover-lift"
              title="Clear chat"
            >
              <Trash2 className="text-white" size={20} />
            </button>
            <button 
              onClick={() => setShowProfile(!showProfile)}
              className="p-2 hover:bg-white/20 rounded-full transition-all duration-200 hover-lift"
              title="Profile"
            >
              <Settings className="text-white" size={20} />
            </button>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="bg-white/60 px-6 py-3 flex items-center justify-between border-b border-purple-100">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <MessageCircle className="text-purple-500" size={16} />
              <span className="text-sm font-medium text-gray-700">{userProfile.messageCount} messages</span>
            </div>
            <div className="flex items-center gap-2">
              <Heart className="text-pink-500" size={16} />
              <span className="text-sm font-medium text-gray-700">{userProfile.daysActive} days active</span>
            </div>
          </div>
          <div className="text-xs text-gray-500 italic">Your safe space 💜 (Free Version)</div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 px-4 py-3 m-4 rounded">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 chat-scroll">
          {messages.map((message, index) => (
            <div
              key={message.id}
              className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'} ${
                message.sender === 'user' ? 'animate-slideInRight' : 'animate-slideInLeft'
              }`}
              style={{ animationDelay: `${index * 0.05}s` }}
            >
              <div
                className={`message-bubble rounded-2xl px-5 py-3 shadow-md ${
                  message.sender === 'user'
                    ? 'bg-gradient-to-br from-purple-500 to-pink-500 text-white'
                    : 'bg-white text-gray-800'
                }`}
              >
                <p className="text-base leading-relaxed whitespace-pre-wrap">{message.text}</p>
                <p
                  className={`text-xs mt-2 ${
                    message.sender === 'user' ? 'text-purple-100' : 'text-gray-400'
                  }`}
                >
                  {formatTime(message.timestamp)}
                  {message.emotion && message.sender === 'ira' && (
                    <span className="ml-2 inline-block">
                      {getEmotionEmoji(message.emotion)}
                    </span>
                  )}
                </p>
              </div>
            </div>
          ))}
          
          {isTyping && (
            <div className="flex justify-start animate-slideInLeft">
              <div className="message-bubble bg-white rounded-2xl px-5 py-4 shadow-md">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                  </div>
                  <span className="text-sm text-gray-500 ml-2">Ira is thinking...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Memory Context Display */}
        {memories.length > 0 && (
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 px-6 py-3 border-t border-purple-100">
            <div className="flex items-center gap-2 text-xs text-gray-600 overflow-x-auto">
              <Sparkles size={14} className="text-purple-500 flex-shrink-0" />
              <span className="font-medium flex-shrink-0">Active Memory:</span>
              {memories.slice(0, 2).map((memory, idx) => (
                <span key={idx} className="bg-white/70 px-2 py-1 rounded-full text-xs whitespace-nowrap">
                  {memory.content}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Input Area */}
        <div className="bg-white p-4 border-t border-gray-200">
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                placeholder="Type your message... (हिंदी में भी बात कर सकते हैं!)"
                className="w-full px-5 py-3 bg-gray-50 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent transition-all duration-200 text-sm"
              />
            </div>
            
            <button
              onClick={handleVoiceRecord}
              className={`p-3 rounded-full transition-all duration-200 hover-lift ${
                isRecording
                  ? 'bg-red-500 text-white recording-pulse'
                  : 'hover:bg-purple-50 text-purple-500'
              }`}
              title={isRecording ? 'Stop recording' : 'Start voice input'}
            >
              {isRecording ? <StopCircle size={22} /> : <Mic size={22} />}
            </button>
            
            <button
              onClick={handleSendMessage}
              disabled={!inputText.trim()}
              className={`p-3 rounded-full transition-all duration-200 hover-lift ${
                inputText.trim()
                  ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg hover:shadow-xl'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
              title="Send message"
            >
              <Send size={22} />
            </button>
          </div>
          
          <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <Volume2 size={12} />
              Voice input supported (Hindi/English)
            </span>
            <span>Press Enter to send • Powered by Gemini (Free)</span>
          </div>
        </div>
      </div>

      {/* Profile Sidebar Overlay */}
      {showProfile && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeInUp"
          onClick={() => setShowProfile(false)}
        >
          <div 
            className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-display font-bold gradient-text">Your Journey with Ira</h2>
              <button onClick={() => setShowProfile(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <ArrowLeft size={20} />
              </button>
            </div>
            
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-purple-100 to-pink-100 rounded-2xl p-6">
                <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <Sparkles className="text-purple-500" size={20} />
                  Your Memories with Ira
                </h3>
                {memories.length > 0 ? (
                  <div className="space-y-3">
                    {memories.slice(0, 5).map((memory, idx) => (
                      <div key={idx} className="bg-white/70 rounded-xl p-3">
                        <p className="text-sm font-medium text-gray-700">{memory.content}</p>
                        <p className="text-xs text-gray-500 mt-1">Type: {memory.type} • Importance: {memory.importance}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">No memories yet. Keep chatting with Ira!</p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl p-4 text-white">
                  <p className="text-3xl font-bold">{userProfile.messageCount}</p>
                  <p className="text-sm opacity-90">Total Messages</p>
                </div>
                <div className="bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl p-4 text-white">
                  <p className="text-3xl font-bold">{userProfile.daysActive}</p>
                  <p className="text-sm opacity-90">Days Together</p>
                </div>
              </div>
              
              <div className="bg-gray-50 rounded-2xl p-6">
                <h3 className="font-semibold text-gray-800 mb-3">About This App</h3>
                <div className="space-y-2 text-sm text-gray-600">
                  <p>• 100% Free - No subscriptions needed</p>
                  <p>• Powered by Google Gemini API</p>
                  <p>• Local SQLite database</p>
                  <p>• Voice input in Hindi/English</p>
                  <p>• Intelligent memory system</p>
                  <p>• Your data stays on your device</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IraClone;