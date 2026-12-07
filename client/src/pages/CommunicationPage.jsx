import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { can, fmtDate, fmtDateTime, fmtTime, initials } from '../utils/synora.js';

function Avatar({ name, url, size = 'sm' }) {
  if (url) {
    return (
      <span className={`avatar ${size}`}>
        <img src={url} alt={name} />
      </span>
    );
  }
  return <span className={`avatar ${size}`}>{initials(name)}</span>;
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca lampiran.'));
    reader.readAsDataURL(file);
  });
}

export default function CommunicationPage({ ctx, onLogout, onToast }) {
  const { role, user } = ctx;
  const isKM = role === 'km' || role === 'super_admin';
  const canAnnC = can(role, 'announcements', 'c');
  const canAnnU = can(role, 'announcements', 'u');
  const canAnnD = can(role, 'announcements', 'd');

  const [tab, setTab] = useState('chat');

  // Chat state
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [msgText, setMsgText] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [sending, setSending] = useState(false);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomForm, setRoomForm] = useState({ name: '', description: '', kind: 'pengurus' });
  const [editMsg, setEditMsg] = useState(null);
  const [editMsgBody, setEditMsgBody] = useState('');

  const fileInputRef = useRef(null);
  const msgsBoxRef = useRef(null);

  // Announcements state
  const [anns, setAnns] = useState([]);
  const [annLoading, setAnnLoading] = useState(false);
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState(null);
  const [annForm, setAnnForm] = useState({ title: '', body: '', pinned: false });

  useEffect(() => {
    document.title = 'Ruang Komunikasi — SYNORA';
  }, []);

  const loadRooms = useCallback(async () => {
    setChatLoading(true);
    try {
      const list = await api.chatRooms();
      setRooms(list);
      setActiveRoom((prev) => list.find((r) => r.id === prev?.id) || list[0] || null);
    } catch (err) {
      onToast(err.message || 'Gagal memuat ruang diskusi.', 'err');
    } finally {
      setChatLoading(false);
    }
  }, [onToast]);

  const loadMessages = useCallback(async () => {
    if (!activeRoom) return;
    try {
      const list = await api.chatMessages(activeRoom.id);
      setMessages(list);
      setTimeout(() => {
        if (msgsBoxRef.current) {
          msgsBoxRef.current.scrollTop = msgsBoxRef.current.scrollHeight;
        }
      }, 50);
    } catch (err) {
      onToast(err.message, 'err');
    }
  }, [activeRoom, onToast]);

  const loadAnns = useCallback(async () => {
    setAnnLoading(true);
    try {
      const list = await api.announcements();
      setAnns(list);
    } catch (err) {
      onToast(err.message || 'Gagal memuat pengumuman.', 'err');
    } finally {
      setAnnLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    if (tab === 'chat') loadRooms();
    else loadAnns();
  }, [tab, loadRooms, loadAnns]);

  useEffect(() => {
    if (tab === 'chat' && activeRoom) {
      loadMessages();
    }
  }, [tab, activeRoom, loadMessages]);

  async function handleCreateRoom(e) {
    e.preventDefault();
    if (!roomForm.name.trim()) return;
    try {
      const created = await api.createChatRoom(roomForm);
      onToast('Ruang dibuat.', 'ok');
      setRoomModalOpen(false);
      setRoomForm({ name: '', description: '', kind: 'pengurus' });
      await loadRooms();
      setActiveRoom(created);
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleDeleteRoom() {
    if (!activeRoom) return;
    if (!window.confirm(`Hapus ruang "${activeRoom.name}" beserta seluruh pesannya?`)) return;
    try {
      await api.deleteChatRoom(activeRoom.id);
      onToast('Ruang dihapus.', 'ok');
      setActiveRoom(null);
      loadRooms();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    const body = msgText.trim();
    if (!body && !pendingFile) return;
    setSending(true);
    try {
      let attachment_name = '';
      let attachment_data = '';
      if (pendingFile) {
        attachment_name = pendingFile.name;
        attachment_data = await readAsDataURL(pendingFile);
      }
      await api.sendChatMessage(activeRoom.id, {
        body,
        attachment_name,
        attachment_data
      });
      setMsgText('');
      setPendingFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadMessages();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSending(false);
    }
  }

  async function handleUpdateMessage(e) {
    e.preventDefault();
    if (!editMsgBody.trim()) return;
    try {
      await api.updateChatMessage(editMsg.id, editMsgBody.trim());
      setEditMsg(null);
      loadMessages();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleDeleteMessage(m) {
    if (!window.confirm('Hapus pesan ini?')) return;
    try {
      await api.deleteChatMessage(m.id);
      loadMessages();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  function openAnnModal(existing = null) {
    setEditingAnn(existing);
    setAnnForm(
      existing
        ? { title: existing.title, body: existing.body, pinned: Boolean(existing.pinned) }
        : { title: '', body: '', pinned: false }
    );
    setAnnModalOpen(true);
  }

  async function handleSaveAnn(e) {
    e.preventDefault();
    if (!annForm.title.trim() || !annForm.body.trim()) {
      return onToast('Judul dan isi pengumuman wajib diisi.', 'warn');
    }
    try {
      if (editingAnn) {
        await api.updateAnnouncement(editingAnn.id, annForm);
        onToast('Pengumuman diperbarui.', 'ok');
      } else {
        await api.createAnnouncement(annForm);
        onToast('Pengumuman dipublikasikan.', 'ok');
      }
      setAnnModalOpen(false);
      loadAnns();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleDeleteAnn(a) {
    if (!window.confirm(`Hapus pengumuman "${a.title}"?`)) return;
    try {
      await api.deleteAnnouncement(a.id);
      onToast('Pengumuman dihapus.', 'ok');
      loadAnns();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  return (
    <AppShell ctx={ctx} pageId="communication" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Ruang Komunikasi</h1>
          <p>Diskusi, berbagi informasi, dan tetap terhubung.</p>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab ${tab === 'chat' ? 'active' : ''}`}
          onClick={() => setTab('chat')}
        >
          <i className="bi bi-chat-dots" /> Ruang Diskusi
        </button>
        <button
          type="button"
          className={`tab ${tab === 'ann' ? 'active' : ''}`}
          onClick={() => setTab('ann')}
        >
          <i className="bi bi-megaphone" /> Pengumuman
        </button>
      </div>

      <div id="tab-body">
        {tab === 'chat' ? (
          chatLoading ? (
            <div className="loading">
              <span className="spinner" />
            </div>
          ) : !rooms.length ? (
            <div className="card">
              <div className="empty">
                <i className="bi bi-chat" />
                Belum ada ruang diskusi yang dapat Anda akses.
              </div>
              {isKM && (
                <div className="center">
                  <button className="btn btn-primary" onClick={() => setRoomModalOpen(true)}>
                    Buat Ruang
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="chat-layout">
              <aside className="chat-rooms">
                {rooms.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`room-item ${r.id === activeRoom?.id ? 'active' : ''}`}
                    onClick={() => setActiveRoom(r)}
                  >
                    <span className="avatar sm">
                      <i
                        className={`bi ${
                          r.kind === 'pengurus' ? 'bi-people-fill' : 'bi-mortarboard-fill'
                        }`}
                      />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <strong>{r.name}</strong>
                      <small>
                        {r.kind === 'pengurus' ? 'Khusus pengurus' : 'Dosen & pengurus'}
                      </small>
                    </span>
                  </button>
                ))}
                {isKM && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm btn-block mt"
                    onClick={() => setRoomModalOpen(true)}
                  >
                    <i className="bi bi-plus-lg" /> Ruang Baru
                  </button>
                )}
              </aside>

              {activeRoom && (
                <section className="chat-main">
                  <div className="chat-head">
                    <div>
                      <strong>{activeRoom.name}</strong>
                      <br />
                      <small className="muted">{activeRoom.description || ''}</small>
                    </div>
                    {isKM && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={handleDeleteRoom}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    )}
                  </div>

                  <div className="chat-msgs" id="msgs" ref={msgsBoxRef}>
                    {!messages.length ? (
                      <div className="empty small">
                        <i className="bi bi-chat" />
                        Belum ada pesan. Mulai percakapan!
                      </div>
                    ) : (
                      messages.map((m) => {
                        const me = m.sender_id === user.id;
                        return (
                          <div className={`msg ${me ? 'me' : ''}`} key={m.id}>
                            <Avatar
                              name={m.profiles?.full_name || 'Pengguna'}
                              url={m.profiles?.avatar_url}
                              size="sm"
                            />
                            <div className="bubble">
                              {!me && (
                                <span className="who">{m.profiles?.full_name || 'Pengguna'}</span>
                              )}
                              {m.body}
                              {m.attachment_name && (
                                <>
                                  <br />
                                  <a
                                    className="att"
                                    href={m.attachment_data}
                                    download={m.attachment_name}
                                  >
                                    <i className="bi bi-paperclip" /> {m.attachment_name}
                                  </a>
                                </>
                              )}
                              <span className="time">
                                {fmtTime(m.created_at)} · {fmtDate(m.created_at)}
                                {m.edited_at ? ' · diubah' : ''}
                              </span>
                            </div>
                            {(me || isKM) && (
                              <div className="msg-actions">
                                {me && m.body && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-icon btn-sm"
                                    title="Ubah"
                                    onClick={() => {
                                      setEditMsg(m);
                                      setEditMsgBody(m.body);
                                    }}
                                  >
                                    <i className="bi bi-pencil" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-icon btn-sm"
                                  title="Hapus"
                                  onClick={() => handleDeleteMessage(m)}
                                >
                                  <i className="bi bi-trash" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form className="chat-compose" onSubmit={handleSendMessage}>
                    <button
                      type="button"
                      className={`btn ${pendingFile ? 'btn-primary' : 'btn-secondary'} btn-icon`}
                      title="Lampirkan dokumen"
                      aria-label="Lampirkan"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <i className="bi bi-paperclip" />
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f && f.size > 5 * 1048576) {
                          onToast('Ukuran lampiran maksimal 5 MB.', 'warn');
                          return;
                        }
                        setPendingFile(f || null);
                      }}
                    />
                    <textarea
                      className="textarea"
                      rows={1}
                      maxLength={4000}
                      placeholder={
                        pendingFile
                          ? `Lampiran: ${pendingFile.name} — tambahkan pesan (opsional)`
                          : 'Ketik pesan...'
                      }
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage(e);
                        }
                      }}
                    />
                    <button
                      type="submit"
                      className="btn btn-primary btn-icon"
                      aria-label="Kirim"
                      disabled={sending}
                    >
                      <i className="bi bi-send-fill" />
                    </button>
                  </form>
                </section>
              )}
            </div>
          )
        ) : (
          <>
            {canAnnC && (
              <div className="toolbar">
                <button
                  className="btn btn-primary"
                  id="new-ann"
                  onClick={() => openAnnModal()}
                >
                  <i className="bi bi-plus-lg" /> Buat Pengumuman
                </button>
              </div>
            )}

            {annLoading ? (
              <div className="loading">
                <span className="spinner" />
              </div>
            ) : !anns.length ? (
              <div className="card">
                <div className="empty">
                  <i className="bi bi-megaphone" />
                  Belum ada pengumuman.
                </div>
              </div>
            ) : (
              anns.map((a) => (
                <div className="card mb" key={a.id}>
                  <div className="flex-between">
                    <h3>
                      {a.pinned && (
                        <i className="bi bi-pin-angle-fill" style={{ color: 'var(--orange)' }} />
                      )}{' '}
                      {a.title}
                    </h3>
                    <div className="flex gap-sm">
                      {canAnnU && (
                        <button
                          className="btn btn-ghost btn-icon"
                          onClick={() => openAnnModal(a)}
                        >
                          <i className="bi bi-pencil" />
                        </button>
                      )}
                      {canAnnD && (
                        <button
                          className="btn btn-danger btn-icon"
                          onClick={() => handleDeleteAnn(a)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      )}
                    </div>
                  </div>
                  <small className="muted">
                    {a.author_name || '-'} · {fmtDateTime(a.created_at)}
                  </small>
                  <p className="mt" style={{ whiteSpace: 'pre-wrap' }}>
                    {a.body}
                  </p>
                </div>
              ))
            )}
          </>
        )}
      </div>

      {/* Modal Ruang Baru */}
      <Modal
        isOpen={roomModalOpen}
        title="Ruang Baru"
        size="sm"
        onClose={() => setRoomModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRoomModalOpen(false)}
            >
              Batal
            </button>
            <button type="submit" form="room-form" className="btn btn-primary">
              Simpan
            </button>
          </>
        }
      >
        <form id="room-form" className="form-grid" onSubmit={handleCreateRoom}>
          <div className="form-group full">
            <label>Nama ruang</label>
            <input
              className="input"
              required
              maxLength={80}
              value={roomForm.name}
              onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Deskripsi</label>
            <input
              className="input"
              maxLength={200}
              value={roomForm.description}
              onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Anggota ruang</label>
            <select
              className="select"
              value={roomForm.kind}
              onChange={(e) => setRoomForm({ ...roomForm, kind: e.target.value })}
            >
              <option value="pengurus">Khusus pengurus (KM, Sekretaris, Bendahara)</option>
              <option value="dosen_pengurus">Dosen & pengurus</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Modal Ubah Pesan */}
      <Modal
        isOpen={Boolean(editMsg)}
        title="Ubah Pesan"
        size="sm"
        onClose={() => setEditMsg(null)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditMsg(null)}
            >
              Batal
            </button>
            <button type="submit" form="edit-msg-form" className="btn btn-primary">
              Simpan
            </button>
          </>
        }
      >
        <form id="edit-msg-form" className="form-grid" onSubmit={handleUpdateMessage}>
          <div className="form-group full">
            <label>Pesan</label>
            <textarea
              className="textarea"
              required
              maxLength={4000}
              value={editMsgBody}
              onChange={(e) => setEditMsgBody(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Buat / Ubah Pengumuman */}
      <Modal
        isOpen={annModalOpen}
        title={editingAnn ? 'Ubah Pengumuman' : 'Buat Pengumuman'}
        size="lg"
        onClose={() => setAnnModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAnnModalOpen(false)}
            >
              Batal
            </button>
            <button type="submit" form="comm-ann-form" className="btn btn-primary">
              Simpan
            </button>
          </>
        }
      >
        <form id="comm-ann-form" className="form-grid" onSubmit={handleSaveAnn}>
          <div className="form-group full">
            <label>Judul</label>
            <input
              className="input"
              required
              maxLength={200}
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Isi pengumuman</label>
            <textarea
              className="textarea"
              required
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label className="check">
              <input
                type="checkbox"
                checked={annForm.pinned}
                onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
              />{' '}
              Sematkan di bagian atas
            </label>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
