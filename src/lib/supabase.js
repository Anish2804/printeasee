import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.REACT_APP_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.REACT_APP_SUPABASE_ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function getShops() {
  const { data, error } = await supabase.from('shops').select('*').order('rating', { ascending: false });
  if (error) throw error;
  return data || [];
}

export function watchShops(callback) {
  getShops().then(callback).catch(console.error);
  const channel = supabase.channel('shops-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'shops' }, () => {
      getShops().then(callback).catch(console.error);
    }).subscribe();
  return () => supabase.removeChannel(channel);
}

export async function createOrder(orderData) {
  const { data, error } = await supabase.from('orders').insert([orderData]).select().single();
  if (error) throw error;
  return data;
}

export async function updateOrderStatus(orderId, status) {
  const { error } = await supabase.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', orderId);
  if (error) throw error;
}

export async function getOrdersByPhone(phone) {
  const { data, error } = await supabase.from('orders').select('*').eq('user_phone', phone).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getAllOrders() {
  const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export function watchUserOrders(phone, callback) {
  getOrdersByPhone(phone).then(callback).catch(console.error);
  const channel = supabase.channel('user-orders-' + phone)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
      getOrdersByPhone(phone).then(callback).catch(console.error);
    }).subscribe();
  return () => supabase.removeChannel(channel);
}

export function watchShopOrders(shopId, callback) {
  getAllOrders().then(callback).catch(console.error);
  const channel = supabase.channel('shop-orders')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
      getAllOrders().then(callback).catch(console.error);
    }).subscribe();
  return () => supabase.removeChannel(channel);
}

export async function uploadFile(file, orderId) {
  const ext = file.name.split('.').pop();
  const filePath = `orders/${orderId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('printease-files').upload(filePath, file, { cacheControl: '3600', upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from('printease-files').getPublicUrl(filePath);
  return data.publicUrl;
}

export async function incrementShopQueue(shopId) {
  const { data } = await supabase.from('shops').select('queue').eq('id', shopId).single();
  await supabase.from('shops').update({ queue: (data?.queue || 0) + 1 }).eq('id', shopId);
}

export async function decrementShopQueue(shopId) {
  const { data } = await supabase.from('shops').select('queue').eq('id', shopId).single();
  await supabase.from('shops').update({ queue: Math.max(0, (data?.queue || 1) - 1) }).eq('id', shopId);
}