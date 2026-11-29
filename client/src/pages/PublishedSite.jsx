import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { buildSandboxedSrcDoc } from './WebsiteBuilder';

export default function PublishedSite() {
  const { id } = useParams();
  const [site, setSite] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      if (!db) {
        setError('Firebase não configurado.');
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'published_websites', id));
        if (!snap.exists()) {
          setError('Website não encontrado.');
          return;
        }
        setSite(snap.data());
      } catch (e) {
        setError(e.message);
      }
    }
    load();
  }, [id]);

  if (error) {
    return <div className="p-10 text-center text-red-300">{error}</div>;
  }
  if (!site) {
    return <div className="p-10 text-center text-slate-400">A carregar website...</div>;
  }

  return (
    <iframe
      title={site.title || 'Website Publicado MALAM AI'}
      sandbox="allow-scripts"
      srcDoc={buildSandboxedSrcDoc(site)}
      className="h-[calc(100vh-68px)] w-full bg-white"
    />
  );
}