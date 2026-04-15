document.addEventListener('DOMContentLoaded', () => {
    // --------------------------------------------------------
    // TAB NAVIGATION
    // --------------------------------------------------------
    const sidebarItems = document.querySelectorAll('.sidebar-menu li');
    const dashboardTabs = document.querySelectorAll('.dashboard-tab');
    const tabTriggers = document.querySelectorAll('.tab-trigger'); // Buttons that also switch tabs

    function switchTab(targetId) {
        // Update sidebar active state
        sidebarItems.forEach(item => {
            if (item.dataset.target === targetId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Hide all tabs and show target
        dashboardTabs.forEach(tab => {
            if (tab.id === targetId) {
                tab.classList.remove('hidden');
                // Adiciona uma leve animação de entrada
                tab.style.opacity = '0';
                setTimeout(() => {
                    tab.style.transition = 'opacity 0.3s ease';
                    tab.style.opacity = '1';
                }, 10);
            } else {
                tab.classList.add('hidden');
            }
        });
    }

    // Bind clicks to sidebar menu
    sidebarItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = item.dataset.target;
            if (targetId) switchTab(targetId);
        });
    });

    // Bind clicks to generic tab triggers
    tabTriggers.forEach(trigger => {
        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = trigger.dataset.target;
            if (targetId) switchTab(targetId);
        });
    });

    // --------------------------------------------------------
    // TOAST NOTIFICATION
    // --------------------------------------------------------
    const toast = document.getElementById('toast');
    function showToast(message) {
        toast.textContent = message;
        toast.classList.remove('hidden');
        toast.style.opacity = '1';
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.classList.add('hidden'), 300);
        }, 3000);
    }


    // --------------------------------------------------------
    // MOCK DATA: Gerando imagens fake para o Dashboard
    // --------------------------------------------------------
    const galleryGrid = document.getElementById('gallery-grid');
    const creditsCountEl = document.getElementById('credits-count');
    const emptyState = document.getElementById('empty-state');
    let currentCredits = 5;
    let hasPhotos = true; // Toggle para testar tela vazia

    if (!hasPhotos) {
        galleryGrid.classList.add('hidden');
        emptyState.classList.remove('hidden');
    } else {
        function createPhotoCard(id) {
            const div = document.createElement('div');
            div.className = 'photo-card';
            div.id = `photo-${id}`;
            const imgSrc = `https://picsum.photos/seed/${id}/400/500`;
            
            div.innerHTML = `
                <img src="${imgSrc}" alt="Ensaio ${id}" class="photo-img">
                <div class="photo-overlay">
                    <div class="photo-top-actions">
                        <button class="icon-btn like-btn" title="Gostei" data-id="${id}">🤍</button>
                        <button class="icon-btn download-btn" title="Baixar" data-id="${id}">⬇️</button>
                    </div>
                    <button class="regenerate-btn" data-id="${id}">Regenerar (1 crédito)</button>
                </div>
            `;
            return div;
        }

        for (let i = 1; i <= 8; i++) {
            galleryGrid.appendChild(createPhotoCard(i));
        }
    }

    // --------------------------------------------------------
    // ACTIONS: Curtir, Baixar e Regenerar
    // --------------------------------------------------------
    galleryGrid.addEventListener('click', (e) => {
        const target = e.target;
        const id = target.getAttribute('data-id');
        if (!id) return;

        if (target.classList.contains('like-btn')) {
            target.classList.toggle('liked');
            target.textContent = target.classList.contains('liked') ? '❤️' : '🤍';
            if (target.classList.contains('liked')) showToast('Foto adicionada aos favoritos!');
        }

        if (target.classList.contains('download-btn')) {
            showToast(`Iniciando download...`);
        }

        if (target.classList.contains('regenerate-btn')) {
            if (currentCredits > 0) {
                const confirmRegen = confirm(`Deseja gastar 1 crédito para regenerar a foto ${id}?`);
                if (confirmRegen) {
                    currentCredits--;
                    creditsCountEl.textContent = currentCredits;
                    
                    const card = document.getElementById(`photo-${id}`);
                    const img = card.querySelector('img');
                    img.style.opacity = '0.5';
                    target.textContent = "Gerando...";
                    target.disabled = true;

                    setTimeout(() => {
                        img.src = `https://picsum.photos/seed/${id + Math.random()}/400/500`;
                        img.style.opacity = '1';
                        target.textContent = "Regenerar (1 crédito)";
                        target.disabled = false;
                        showToast('Nova foto gerada!');
                    }, 2000);
                }
            } else {
                alert("Você não tem mais créditos. Compre mais na aba Créditos.");
                switchTab('tab-creditos');
            }
        }
    });

    document.getElementById('btn-download-all')?.addEventListener('click', () => {
        const likedPhotos = document.querySelectorAll('.like-btn.liked');
        if (likedPhotos.length === 0) {
            alert("Curta (❤️) algumas fotos primeiro para baixar as selecionadas.");
        } else {
            showToast(`Baixando ${likedPhotos.length} fotos em ZIP!`);
        }
    });

    // --------------------------------------------------------
    // NOVO ENSAIO (Upload e Estilos)
    // --------------------------------------------------------
    let newShootFiles = [];
    let newShootStyle = null;
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const stylesSelection = document.getElementById('styles-selection');
    const styleCards = document.querySelectorAll('.style-card');
    const btnGenerate = document.getElementById('btn-generate');
    const uploadArea = document.getElementById('upload-area');

    if (fileInput) {
        fileInput.addEventListener('change', handleFiles);
        uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.classList.add('dragover'); });
        uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
        uploadArea.addEventListener('drop', (e) => { e.preventDefault(); uploadArea.classList.remove('dragover'); handleFiles({ target: { files: e.dataTransfer.files } }); });
    }

    function handleFiles(e) {
        const files = Array.from(e.target.files).filter(file => file.type.startsWith('image/'));
        files.forEach(file => {
            if (newShootFiles.length >= 10) return; // Limite visual
            newShootFiles.push(file);
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = document.createElement('img');
                img.src = e.target.result;
                img.className = 'preview-img';
                previewContainer.appendChild(img);
            };
            reader.readAsDataURL(file);
        });
        checkNewShootState();
    }

    styleCards.forEach(card => {
        card.addEventListener('click', () => {
            if (stylesSelection.classList.contains('disabled')) return;
            styleCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            newShootStyle = card.getAttribute('data-style');
            checkNewShootState();
        });
    });

    function checkNewShootState() {
        if (newShootFiles.length > 0) {
            stylesSelection.classList.remove('disabled');
        }
        if (newShootFiles.length > 0 && newShootStyle) {
            btnGenerate.classList.remove('disabled');
        }
    }

    btnGenerate?.addEventListener('click', () => {
        if (!btnGenerate.classList.contains('disabled')) {
            showToast("Enviando fotos e gerando ensaio...");
            setTimeout(() => {
                switchTab('tab-ensaios');
            }, 1500);
        }
    });

    // Profile Click (Simula abrir ajustes)
    document.getElementById('user-profile-btn')?.addEventListener('click', () => {
        switchTab('tab-ajustes');
    });
});