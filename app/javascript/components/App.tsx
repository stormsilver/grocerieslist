import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import { ApiProvider } from '../contexts/ApiContext';
import { CurrentStoreProvider } from '../contexts/CurrentStoreContext';
import { Layout } from './Layout';
import { List } from './List';
import { Shop } from './Shop';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 0,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
  queryCache: new QueryCache({
    onError: (error) => {
      console.error(error);
    },
  }),
});

export const App = () => {
  return (
    <Router>
      <QueryClientProvider client={queryClient}>
        <ApiProvider>
          <CurrentStoreProvider>
            <Layout>
              <Routes>
                <Route path="/" element={<Navigate to="/list" />} />
                <Route path="/list" element={<List />} />
                <Route path="/shop" element={<Shop />} />
              </Routes>
            </Layout>
          </CurrentStoreProvider>
        </ApiProvider>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </Router>
  );
};
