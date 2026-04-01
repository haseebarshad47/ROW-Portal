'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Query,
  onSnapshot,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
  collection,
  doc,
  query,
  CollectionReference,
  DocumentReference,
  DocumentSnapshot,
} from 'firebase/firestore';
import { useFirestore } from '../provider';


/** Utility type to add an 'id' field to a given type T. */
export type WithId<T> = T & { id: string };

/**
 * Interface for the return value of the useCollection hook.
 * @template T Type of the document data.
 */
export interface UseCollectionResult<T> {
  data: WithId<T>[] | null; // Document data with ID, or null.
  isLoading: boolean;       // True if loading.
  error: FirestoreError | null; // Error object, or null.
}

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 * @template T Optional type for document data. Defaults to any.
 * @param {Query | null} [query] - A Firestore Query object. If null, the hook will not fetch data.
 * @returns {UseCollectionResult<T>} Object with data, isLoading, error.
 */
export function useCollection<T = any>(
    path: string,
    queryFn?: (ref: CollectionReference) => Query
  ): UseCollectionResult<T> {
  
    const [data, setData] = useState<WithId<T>[] | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<FirestoreError | null>(null);
    const db = useFirestore();
  
    useEffect(() => {
      if (!db) {
        setIsLoading(false);
        return;
      }

      const ref = collection(db, path);
      const q = queryFn ? query(ref, queryFn(ref)) : ref;
  
      const unsubscribe = onSnapshot(
        q,
        (snapshot: QuerySnapshot<DocumentData>) => {
          const results: WithId<T>[] = snapshot.docs.map(doc => ({
            ...(doc.data() as T),
            id: doc.id,
          }));
          setData(results);
          setError(null);
          setIsLoading(false);
        },
        (err: FirestoreError) => {
          console.error(`Error fetching collection ${path}:`, err);
          setError(err);
          setData(null);
          setIsLoading(false);
        }
      );
  
      return () => unsubscribe();
    }, [db, path, queryFn]);
  
    return { data, isLoading, error };
  }
  

/**
 * Interface for the return value of the useDoc hook.
 * @template T Type of the document data.
 */
export interface UseDocResult<T> {
  data: WithId<T> | null; // Document data with ID, or null.
  isLoading: boolean;       // True if loading.
  error: FirestoreError | null; // Error object, or null.
}

/**
 * React hook to subscribe to a single Firestore document in real-time.
 * @template T Optional type for document data. Defaults to any.
 * @param {DocumentReference | null} [ref] - A Firestore DocumentReference object. If null, the hook will not fetch data.
 * @returns {UseDocResult<T>} Object with data, isLoading, error.
 */
export function useDoc<T = any>(
    path: string
  ): UseDocResult<T> {
    const [data, setData] = useState<WithId<T> | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<FirestoreError | null>(null);
    const db = useFirestore();
  
    useEffect(() => {
        if (!db) {
            setIsLoading(false);
            return;
        }

      const docRef = doc(db, path);
  
      const unsubscribe = onSnapshot(
        docRef,
        (snapshot: DocumentSnapshot<DocumentData>) => {
          if (snapshot.exists()) {
            setData({ ...(snapshot.data() as T), id: snapshot.id });
          } else {
            setData(null);
          }
          setError(null);
          setIsLoading(false);
        },
        (err: FirestoreError) => {
          console.error(`Error fetching document ${path}:`, err);
          setError(err);
          setData(null);
          setIsLoading(false);
        }
      );
  
      return () => unsubscribe();
    }, [db, path]);
  
    return { data, isLoading, error };
  }
  