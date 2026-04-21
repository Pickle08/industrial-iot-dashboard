import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, Thermometer, Zap, AlertTriangle, Download, Bell, Cpu } from 'lucide-react';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("Waduh, variabel environment belum kebaca! Cek file .env lo.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function App() {
  const [logs, setLogs] = useState([]);
  const [latestData, setLatestData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('all');

  // Ambil daftar device dari tabel public.devices
  const fetchDevices = async () => {
    const { data } = await supabase.from('devices').select('*');
    if (data) setDevices(data);
  };

  const downloadCSV = () => {
    if (logs.length === 0) return;
    const headers = ["created_at", "device_id", "temperature", "vibration", "voltage", "prediction_label"];
    const csvRows = logs.map(log => 
      headers.map(header => JSON.stringify(log[header] || "")).join(",")
    );
    const csvString = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `industrial_report_${new Date().getTime()}.csv`);
    link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    fetchDevices();

    const fetchInitialData = async () => {
      const { data } = await supabase
        .from('sensor_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30); // Ambil lebih banyak karena ada banyak device
      
      if (data) {
        const formattedData = data.reverse();
        setLogs(formattedData);
        setLatestData(formattedData[formattedData.length - 1]);
        const initialAlerts = data.filter(d => d.prediction_label !== 'Normal').slice(0, 5);
        setAlerts(initialAlerts);
      }
    };

    fetchInitialData();

    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'sensor_logs' },
        (payload) => {
          setLatestData(payload.new);
          setLogs((prevLogs) => {
            const newLogs = [...prevLogs, payload.new];
            return newLogs.slice(-50); // Simpan 50 data terakhir di memory
          });

          if (payload.new.prediction_label !== 'Normal') {
            setAlerts((prevAlerts) => [payload.new, ...prevAlerts].slice(0, 5));
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Logika Filter Data untuk Grafik & Card
  const displayedLogs = selectedDeviceId === 'all' 
    ? logs 
    : logs.filter(l => l.device_id === selectedDeviceId);

  const currentLatest = selectedDeviceId === 'all'
    ? latestData
    : displayedLogs[displayedLogs.length - 1] || latestData;

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 font-sans">
      {/* Header */}
      <header className="mb-10 flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-blue-400">CorePulse IoT</h1>
          <p className="text-slate-400">Multi-Generator Monitoring System</p>
        </div>
        
        <div className="flex flex-wrap gap-4 items-center">
          {/* Selector Device */}
          <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 p-1 rounded-lg">
            <Cpu size={18} className="ml-2 text-slate-400" />
            <select 
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="bg-transparent text-sm p-2 outline-none cursor-pointer"
            >
              <option value="all">View All Engines</option>
              {devices.map(dev => (
                <option key={dev.id} value={dev.id}>{dev.name}</option>
              ))}
            </select>
          </div>

          <button onClick={downloadCSV} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition font-medium">
            <Download size={18} /> Export CSV
          </button>
        </div>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <StatCard title="Temperature" value={currentLatest ? `${currentLatest.temperature}°C` : '--'} icon={<Thermometer className="text-orange-400" />} label={currentLatest?.prediction_label} />
        <StatCard title="Vibration" value={currentLatest ? `${currentLatest.vibration} g` : '--'} icon={<Activity className="text-blue-400" />} />
        <StatCard title="Voltage" value={currentLatest ? `${currentLatest.voltage} V` : '--'} icon={<Zap className="text-yellow-400" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Chart */}
        <div className="lg:col-span-3 bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-semibold">Live Performance Trend</h3>
            <span className="text-xs text-slate-500 uppercase tracking-widest">
              {selectedDeviceId === 'all' ? 'Mixed Data' : 'Isolated Stream'}
            </span>
          </div>
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={displayedLogs}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="created_at" hide />
                <YAxis domain={['auto', 'auto']} stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px' }} />
                <Line type="monotone" dataKey="temperature" stroke="#3b82f6" strokeWidth={3} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Incident Log */}
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
          <div className="flex items-center gap-2 mb-6 text-red-400">
            <Bell size={20} />
            <h3 className="text-lg font-semibold">Incident Log</h3>
          </div>
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-10 italic">Secure. No issues.</p>
            ) : (
              alerts.map((alert, i) => (
                <div key={i} className="border-l-4 border-red-500 bg-slate-900/50 p-3 rounded-r-lg">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                    <span>{new Date(alert.created_at).toLocaleTimeString()}</span>
                    <span className="font-mono">{alert.device_id.slice(0, 8)}...</span>
                  </div>
                  <p className="text-sm font-bold text-red-400">{alert.prediction_label} Alert</p>
                  <p className="text-xs text-slate-300">Temp: {alert.temperature}°C</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, label }) {
  const isAlert = label === 'Critical' || label === 'Warning';
  return (
    <div className={`bg-slate-800 p-6 rounded-2xl border ${isAlert ? 'border-red-500' : 'border-slate-700'} transition-all duration-500 shadow-lg`}>
      <div className="flex justify-between items-start mb-4">
        <div className="p-3 bg-slate-900 rounded-lg">{icon}</div>
        {label && (
          <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${label === 'Normal' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
            {label}
          </span>
        )}
      </div>
      <p className="text-slate-400 text-sm">{title}</p>
      <h2 className="text-3xl font-bold mt-1 font-mono tracking-tight">{value}</h2>
    </div>
  );
}

export default App;