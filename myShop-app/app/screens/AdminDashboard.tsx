import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Button, StyleSheet, Dimensions, ScrollView, TouchableOpacity } from 'react-native';
import { LineChart, BarChart } from 'react-native-chart-kit';
import { adminLogin, fetchSalesMetrics, fetchProductMetrics } from '../api/adminApi';

const screenWidth = Dimensions.get('window').width;

const AdminDashboard = () => {
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [range, setRange] = useState('7d');
  const [sales, setSales] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    if (token) {
      fetchSalesMetrics(token, range).then(setSales).catch(console.error);
      fetchProductMetrics(token, range).then(setProducts).catch(console.error);
    }
  }, [token, range]);

  if (!token) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Admin Login</Text>
        <TextInput secureTextEntry value={password} onChangeText={setPassword} style={styles.input} placeholder="Password" />
        <Button title="Login" onPress={async () => {
          try {
            const res = await adminLogin(password);
            setToken(res.token);
          } catch {
            alert('Invalid credentials');
          }
        }} />
      </View>
    );
  }

  const salesData = {
    labels: sales.length ? sales.map(s => s.date) : ['N/A'],
    datasets: [{ data: sales.length ? sales.map(s => s.total_orders) : [0] }]
  };

  const productData = {
    labels: products.length ? products.map(p => p.category.substring(0, 5)) : ['N/A'],
    datasets: [{ data: products.length ? products.map(p => p.count) : [0] }]
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.row}>
        {['7d', '30d', 'ytd'].map(r => (
          <TouchableOpacity key={r} style={[styles.tab, range === r && styles.activeTab]} onPress={() => setRange(r)}>
            <Text style={range === r ? styles.activeTabText : styles.tabText}>{r.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.chartTitle}>Sales Growth (Orders)</Text>
      <LineChart data={salesData} width={screenWidth - 20} height={220} yAxisLabel="" yAxisSuffix="" chartConfig={chartConfig} style={styles.chart} bezier />

      <Text style={styles.chartTitle}>New Catalog Additions (by Category)</Text>
      <BarChart data={productData} width={screenWidth - 20} height={220} yAxisLabel="" yAxisSuffix="" chartConfig={chartConfig} style={styles.chart} />
    </ScrollView>
  );
};

const chartConfig = {
  backgroundColor: '#ffffff',
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
};

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#fff', padding: 10 },
  title: { fontSize: 24, marginBottom: 20 },
  input: { borderWidth: 1, borderColor: '#ccc', padding: 10, width: 200, marginBottom: 20 },
  row: { flexDirection: 'row', justifyContent: 'center', marginBottom: 20 },
  tab: { padding: 10, marginHorizontal: 5, backgroundColor: '#eee', borderRadius: 5 },
  activeTab: { backgroundColor: '#1FE687' },
  tabText: { color: '#333' },
  activeTabText: { color: '#fff', fontWeight: 'bold' },
  chartTitle: { fontSize: 16, fontWeight: 'bold', marginVertical: 10, textAlign: 'center' },
  chart: { marginVertical: 8, borderRadius: 16 }
});

export default AdminDashboard;
