#!/usr/bin/env node

const BASE_URL = 'http://localhost:5000';

async function testAuth() {
  console.log('🧪 Testando rotas de autenticação...\n');
  
  const testEmail = `test-${Date.now()}@aikido.local`;
  const testPassword = 'TestPassword123!';
  
  try {
    // Test 1: Sign Up
    console.log('1️⃣  Testando POST /api/auth/signup');
    const signupRes = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
        firstName: 'Test',
        lastName: 'User'
      })
    });
    
    console.log(`   Status: ${signupRes.status}`);
    const signupData = await signupRes.json() as any;
    console.log(`   Response:`, signupData);
    
    if (signupRes.ok) {
      console.log('✅ Sign up funcionou!\n');
    } else {
      console.log('❌ Sign up falhou!\n');
      return;
    }
    
    // Test 2: Login
    console.log('2️⃣  Testando POST /api/auth/login');
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword
      })
    });
    
    console.log(`   Status: ${loginRes.status}`);
    const loginData = await loginRes.json() as any;
    console.log(`   Response:`, loginData);
    
    if (loginRes.ok) {
      console.log('✅ Login funcionou!\n');
    } else {
      console.log('❌ Login falhou!\n');
    }
    
    // Test 3: Get user
    console.log('3️⃣  Testando GET /api/auth/user');
    const userRes = await fetch(`${BASE_URL}/api/auth/user`, {
      headers: { 'Content-Type': 'application/json' }
    });
    
    console.log(`   Status: ${userRes.status}`);
    const userData = await userRes.json() as any;
    console.log(`   Response:`, userData);
    
  } catch (error: any) {
    console.error('❌ Erro ao testar rotas:', error.message);
    console.log('\n⚠️  Certifique-se de que o servidor está rodando em http://localhost:5000');
  }
}

testAuth();
