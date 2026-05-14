const API_URL = 'http://localhost:8000'; // Adjust as needed

async function testCheckout() {
  console.log('Testing checkout with trailing space in email...');
  const orderData = {
    email: 'testuser@example.com   ', // Trailing spaces
    products: [{ product_id: 1, quantity: 1 }]
  };

  const response = await fetch(`${API_URL}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderData)
  });

  const data = await response.json();
  if (response.ok) {
    if (data.customer_email === 'testuser@example.com') {
      console.log('✅ Test Passed: Email was successfully trimmed and stored!');
    } else {
      console.error('❌ Test Failed: Email was NOT trimmed. Value stored: ' + data.customer_email);
      process.exit(1);
    }
  } else {
    console.error('❌ Test Failed: Received error response', data);
    process.exit(1);
  }
}

testCheckout();
