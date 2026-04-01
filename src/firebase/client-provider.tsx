"use client";

import React, { createContext, useContext, useMemo } from 'react';
import { FirebaseApp, initializeApp } from 'firebase/app';
import { Firestore, getFirestore } from 'firebase/firestore';
import { Auth, getAuth } from 'firebase/auth';

import { firebaseConfig } from './config';
import { FirebaseProvider } from './provider';

interface FirebaseContextValue {
  app: FirebaseApp;
  firestore: Firestore;
  auth: Auth;
}

const FirebaseContext = createContext<FirebaseContextValue | undefined>(
  undefined
);

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseClientProvider');
  }
  return context;
};

let app: FirebaseApp;
let firestore: Firestore;
let auth: Auth;

export const FirebaseClientProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const services = useMemo(() => {
    if (!app) {
      app = initializeApp(firebaseConfig);
      firestore = getFirestore(app);
      auth = getAuth(app);
    }
    return { app, firestore, auth };
  }, []);

  return (
    <FirebaseProvider
      app={services.app}
      auth={services.auth}
      firestore={services.firestore}
    >
      {children}
    </FirebaseProvider>
  );
};
