(function() {
    const JournalNotesModule = {
        data: {
            company_id: 1,
            notes: [],
            editingNoteId: null
        },

        getLocalDateStr: function(offsetDays = 0) {
            const d = new Date();
            if (offsetDays) d.setDate(d.getDate() + offsetDays);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        },

        init: async function() {
            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            this.data.company_id = session.company_id || 1;
            this.cancelEdit();

            // Set default local dates
            const today = this.getLocalDateStr(0);
            const fromDateStr = this.getLocalDateStr(-30);

            document.getElementById('jnNoteDate').value = today;
            document.getElementById('jnFromDate').value = fromDateStr;
            document.getElementById('jnToDate').value = today;

            this.setupCustomDropdowns();

            if (!window._jnGlobalDocClickBound) {
                window._jnGlobalDocClickBound = true;
                document.addEventListener('click', (e) => {
                    if (!e.target.closest('.custom-select-dropdown')) {
                        document.querySelectorAll('#journalNotesContainer .custom-select-dropdown.open').forEach(dd => {
                            dd.classList.remove('open');
                        });
                    }
                });
            }

            // Load Users & Notes in parallel
            await Promise.all([
                this.loadUsersForNotifications(),
                this.loadNotes()
            ]);
        },

        loadUsersForNotifications: async function() {
            const notifySelect = document.getElementById('jnNotifyTarget');
            const ddMenu = document.querySelector('#jnNotifyTargetDropdown .custom-select-menu');
            if (!notifySelect) return;

            notifySelect.innerHTML = `
                <option value="0">Do Not Send Notification</option>
                <option value="ALL">All Users</option>
            `;
            if (ddMenu) {
                ddMenu.innerHTML = `
                    <div class="custom-select-option selected" data-value="0">Do Not Send Notification</div>
                    <div class="custom-select-option" data-value="ALL">All Users</div>
                `;
            }

            try {
                const res = await fetch(`api/admin.php?action=get_users&company_id=${this.data.company_id}`);
                if (res.ok) {
                    const usersList = await res.json();
                    if (Array.isArray(usersList)) {
                        usersList.forEach(u => {
                            if (u.username) {
                                const opt = document.createElement('option');
                                opt.value = u.username;
                                opt.textContent = `User: ${u.username}`;
                                notifySelect.appendChild(opt);
                                if (ddMenu) {
                                    const item = document.createElement('div');
                                    item.className = 'custom-select-option';
                                    item.dataset.value = u.username;
                                    item.textContent = `User: ${u.username}`;
                                    ddMenu.appendChild(item);
                                }
                            }
                        });
                    }
                }
            } catch (e) {
                console.error("Failed to load users for notifications:", e);
            }
            this.syncCustomDropdownTexts();
        },

        saveNote: async function() {
            const date = document.getElementById('jnNoteDate').value;
            const title = document.getElementById('jnTitle').value.trim();
            const content = document.getElementById('jnContent').value.trim();
            
            const notifySelect = document.getElementById('jnNotifyTarget');
            const notifyValue = notifySelect ? notifySelect.value : '0';

            if (!date || !title || !content) {
                alert("Please fill out Note Date, Title, and Content fields.");
                return;
            }

            const payload = {
                note_date: date,
                title: title,
                content: content,
                notify_users: notifyValue
            };
            
            if (this.data.editingNoteId) {
                payload.id = this.data.editingNoteId;
            }

            const btn = document.getElementById('btnSaveNote');
            btn.disabled = true;
            btn.innerHTML = this.data.editingNoteId ? '<i class="fas fa-spinner fa-spin"></i> Updating...' : '<i class="fas fa-spinner fa-spin"></i> Saving...';

            try {
                const res = await fetch(`api/journal_notes.php?action=save_note&company_id=${this.data.company_id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                
                const result = await res.json();
                if (res.ok && result.status === 'success') {
                    alert(this.data.editingNoteId ? "Note updated successfully!" : "Note saved successfully!");
                    if (this.data.editingNoteId) {
                        this.cancelEdit();
                    } else {
                        this.clearForm();
                    }
                    this.loadNotes();
                } else {
                    alert("Error: " + (result.error || "Unknown error"));
                }
            } catch (err) {
                console.error("Error saving note:", err);
                alert("Failed to save note.");
            } finally {
                btn.disabled = false;
                btn.innerHTML = this.data.editingNoteId ? '<i class="fas fa-check"></i> Update Note' : '<i class="fas fa-save"></i> Save Note';
            }
        },

        clearForm: function() {
            document.getElementById('jnTitle').value = '';
            document.getElementById('jnContent').value = '';
            
            const notifySelect = document.getElementById('jnNotifyTarget');
            if (notifySelect) notifySelect.value = '0';
            if (this.syncCustomDropdownTexts) this.syncCustomDropdownTexts();

            document.getElementById('jnNoteDate').value = this.getLocalDateStr(0);
        },

        loadToday: function() {
            const today = this.getLocalDateStr(0);
            document.getElementById('jnFromDate').value = today;
            document.getElementById('jnToDate').value = today;
            this.loadNotes();
        },

        loadNotes: async function() {
            const from = document.getElementById('jnFromDate').value;
            const to = document.getElementById('jnToDate').value;

            if (!from || !to) return;

            try {
                const res = await fetch(`api/journal_notes.php?action=get_notes&from_date=${from}&to_date=${to}&company_id=${this.data.company_id}`);
                if (res.ok) {
                    this.data.notes = await res.json();
                    this.renderNotes();
                }
            } catch (err) {
                console.error("Error loading notes:", err);
            }
        },

        renderNotes: function() {
            const container = document.getElementById('jnNotesList');
            const countLabel = document.getElementById('jnNotesCount');
            if (!container) return;
            
            container.innerHTML = '';

            if (countLabel) {
                countLabel.textContent = `Found: ${this.data.notes.length} note(s)`;
            }

            if (this.data.notes.length === 0) {
                container.innerHTML = '<div style="padding: 35px 20px; text-align: center; color: #94a3b8; font-size: 12px;"><i class="fas fa-folder-open" style="font-size: 20px; display:block; margin-bottom: 6px;"></i>No notes found for this date range.</div>';
                return;
            }

            const session = JSON.parse(localStorage.getItem('softifyx_session') || '{}');
            const isAdmin = session.username === 'Administrator' || session.username === 'Admin' || session.role === 'Admin';

            this.data.notes.forEach(note => {
                const div = document.createElement('div');
                div.className = 'jn-note-item';

                const targetUser = note.notify_users;
                let notifyBadge = '';
                if (targetUser === 'ALL') {
                    notifyBadge = `<span class="jn-badge-all"><i class="fas fa-bell"></i> All Users</span>`;
                } else if (targetUser !== '0' && targetUser !== 0 && targetUser) {
                    notifyBadge = `<span class="jn-badge-user"><i class="fas fa-bell"></i> User: ${this.escapeHTML(targetUser)}</span>`;
                }

                div.innerHTML = `
                    <div class="jn-note-header" onclick="const body = this.nextElementSibling; body.style.display = body.style.display === 'block' ? 'none' : 'block';">
                        <div style="display: flex; flex-direction: column; gap: 3px;">
                            <strong style="color: #1e293b; font-size: 13px;">${this.escapeHTML(note.title)}</strong>
                            <div style="font-size: 10px; color: #64748b; display: flex; align-items: center; gap: 8px;">
                                <span><i class="far fa-calendar-alt"></i> ${note.note_date}</span>
                                <span><i class="far fa-user"></i> By: ${this.escapeHTML(note.created_by)}</span>
                            </div>
                        </div>
                        <div style="flex-shrink: 0; display: flex; align-items: center; gap: 6px;">
                            ${notifyBadge}
                            ${isAdmin ? `
                                <button onclick="event.stopPropagation(); window.JournalNotesModule.editNote(${note.id})" style="background: none; border: none; color: var(--theme-primary, #1F4E79); cursor: pointer; padding: 2px 5px; font-size: 11px;" title="Edit Note"><i class="fas fa-edit"></i></button>
                                <button onclick="event.stopPropagation(); window.JournalNotesModule.deleteNote(${note.id})" style="background: none; border: none; color: #ef4444; cursor: pointer; padding: 2px 5px; font-size: 11px;" title="Delete Note"><i class="fas fa-trash-alt"></i></button>
                            ` : ''}
                            <i class="fas fa-chevron-down" style="color: #94a3b8; font-size: 11px;"></i>
                        </div>
                    </div>
                    <div class="jn-note-body">
                        ${this.escapeHTML(note.content)}
                    </div>
                `;
                container.appendChild(div);
            });
        },

        editNote: function(id) {
            const note = this.data.notes.find(n => n.id == id);
            if (!note) return;
            
            this.data.editingNoteId = id;
            
            document.getElementById('jnNoteDate').value = note.note_date;
            document.getElementById('jnTitle').value = note.title;
            document.getElementById('jnContent').value = note.content;
            
            const notifySelect = document.getElementById('jnNotifyTarget');
            if (notifySelect) notifySelect.value = note.notify_users;
            if (this.syncCustomDropdownTexts) this.syncCustomDropdownTexts();
            
            const btn = document.getElementById('btnSaveNote');
            if (btn) {
                btn.innerHTML = '<i class="fas fa-check"></i> Update Note';
                btn.style.background = '#10b981'; // Green background for Update
            }
            
            let cancelBtn = document.getElementById('btnCancelEditNote');
            if (!cancelBtn) {
                cancelBtn = document.createElement('button');
                cancelBtn.id = 'btnCancelEditNote';
                cancelBtn.innerHTML = '<i class="fas fa-times"></i> Cancel Edit';
                cancelBtn.style.cssText = 'height: 38px; background: #64748b; color: white; border: none; border-radius: 4px; font-weight: bold; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 5px; width: 100%;';
                cancelBtn.onclick = () => this.cancelEdit();
                btn.parentElement.appendChild(cancelBtn);
            }
        },

        cancelEdit: function() {
            this.data.editingNoteId = null;
            this.clearForm();
            const btn = document.getElementById('btnSaveNote');
            if (btn) {
                btn.innerHTML = '<i class="fas fa-save"></i> Save Note';
                btn.style.background = 'var(--theme-primary, #1F4E79)';
            }
            const cancelBtn = document.getElementById('btnCancelEditNote');
            if (cancelBtn) cancelBtn.remove();
        },

        deleteNote: async function(id) {
            if (!confirm("Are you sure you want to delete this note?")) return;
            
            try {
                const res = await fetch(`api/journal_notes.php?action=delete_note&company_id=${this.data.company_id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: id })
                });
                
                const result = await res.json();
                if (res.ok && result.status === 'success') {
                    alert("Note deleted successfully!");
                    if (this.data.editingNoteId == id) {
                        this.cancelEdit();
                    }
                    this.loadNotes();
                } else {
                    alert("Error: " + (result.error || "Unknown error"));
                }
            } catch (err) {
                console.error("Error deleting note:", err);
                alert("Failed to delete note.");
            }
        },

        setupCustomDropdowns: function() {
            const container = document.getElementById('journalNotesContainer');
            if (!container) return;

            container.querySelectorAll('.custom-select-dropdown').forEach(dd => {
                if (dd.dataset.bound === '1') return;
                dd.dataset.bound = '1';

                const trigger = dd.querySelector('.custom-select-trigger');
                const menu = dd.querySelector('.custom-select-menu');
                const selectId = dd.dataset.selectId;

                if (trigger) {
                    trigger.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const wasOpen = dd.classList.contains('open');
                        container.querySelectorAll('.custom-select-dropdown.open').forEach(o => o.classList.remove('open'));
                        if (!wasOpen) dd.classList.add('open');
                    });

                    trigger.addEventListener('keydown', (e) => {
                        const opts = Array.from(dd.querySelectorAll('.custom-select-option'));
                        if (!opts.length) return;
                        let idx = opts.findIndex(o => o.classList.contains('highlighted') || o.classList.contains('selected'));
                        if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            dd.classList.add('open');
                            idx = (idx + 1) % opts.length;
                            opts.forEach(o => o.classList.remove('highlighted'));
                            opts[idx].classList.add('highlighted');
                            opts[idx].scrollIntoView({ block: 'nearest' });
                        } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            dd.classList.add('open');
                            idx = idx <= 0 ? opts.length - 1 : idx - 1;
                            opts.forEach(o => o.classList.remove('highlighted'));
                            opts[idx].classList.add('highlighted');
                            opts[idx].scrollIntoView({ block: 'nearest' });
                        } else if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (!dd.classList.contains('open')) {
                                dd.classList.add('open');
                            } else {
                                const targetOpt = opts[idx >= 0 ? idx : 0];
                                if (targetOpt) targetOpt.click();
                            }
                        } else if (e.key === 'Escape') {
                            dd.classList.remove('open');
                        }
                    });
                }

                if (menu) {
                    menu.addEventListener('click', (e) => {
                        const opt = e.target.closest('.custom-select-option');
                        if (!opt) return;
                        const val = opt.dataset.value !== undefined ? opt.dataset.value : '';
                        const selectEl = document.getElementById(selectId);
                        if (selectEl) {
                            selectEl.value = val;
                            selectEl.dispatchEvent(new Event('change'));
                        }
                        dd.classList.remove('open');
                        this.syncCustomDropdownTexts();
                    });
                }
            });
        },

        syncCustomDropdownTexts: function() {
            const container = document.getElementById('journalNotesContainer');
            if (!container) return;
            container.querySelectorAll('.custom-select-dropdown').forEach(dd => {
                const selectEl = document.getElementById(dd.dataset.selectId);
                const textEl = dd.querySelector('.custom-select-text');
                if (!selectEl || !textEl) return;
                const val = selectEl.value;
                const selectedOpt = selectEl.options[selectEl.selectedIndex];
                textEl.textContent = selectedOpt ? selectedOpt.textContent : '';
                dd.querySelectorAll('.custom-select-option').forEach(opt => {
                    opt.classList.toggle('selected', String(opt.dataset.value ?? '') === String(val));
                    opt.classList.remove('highlighted');
                });
            });
        },

        escapeHTML: function(str) {
            if (!str) return '';
            return str.replace(/[&<>'"]/g, 
                tag => ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    "'": '&#39;',
                    '"': '&quot;'
                }[tag] || tag)
            );
        }
    };

    window.JournalNotesModule = JournalNotesModule;
})();
