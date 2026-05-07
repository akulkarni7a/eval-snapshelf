import { NavigationContainer } from '@react-navigation/native';
import ProductsStackNav from './app/navigation/ProductsStack';
import Toast from 'react-native-toast-message';

export default function App() {
  return (
    <>
      <NavigationContainer>
        <ProductsStackNav />
      </NavigationContainer>
      <Toast />
    </>
  );
}
