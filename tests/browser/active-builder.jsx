import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
// This is the component selected by App.jsx's /presentations/:id route.
import PresentationBuilder from '../../src/pages/PresentationBuilder';
import '../../src/index.css';
createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/presentations/synthetic-builder']}><Routes><Route path="/presentations/:id" element={<PresentationBuilder/>}/></Routes></MemoryRouter></QueryClientProvider>);
