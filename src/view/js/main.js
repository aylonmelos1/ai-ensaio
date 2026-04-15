document.addEventListener('DOMContentLoaded', () => {
    // Smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });

    // Upload & Interactive Area State
    let uploadedFiles = [];
    let selectedStyle = null;

    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const stylesSelection = document.getElementById('styles-selection');
    const styleCards = document.querySelectorAll('.style-card');
    const checkoutActions = document.getElementById('checkout-actions');
    const btnContinue = document.getElementById('btn-continue');

    // Drag and Drop Events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        uploadArea.addEventListener(eventName, () => {
            uploadArea.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        uploadArea.addEventListener(eventName, () => {
            uploadArea.classList.remove('dragover');
        }, false);
    });

    uploadArea.addEventListener('drop', handleDrop, false);
    fileInput.addEventListener('change', handleFilesSelect, false);

    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }

    function handleFilesSelect(e) {
        const files = e.target.files;
        handleFiles(files);
    }

    function handleFiles(files) {
        const newFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
        
        // MVP: Limit to 10 files for preview purposes
        const totalFiles = uploadedFiles.length + newFiles.length;
        if (totalFiles > 10) {
            alert('Você pode enviar no máximo 10 fotos.');
            return;
        }

        newFiles.forEach(file => {
            uploadedFiles.push(file);
            previewFile(file);
        });

        checkState();
    }

    function previewFile(file) {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onloadend = function() {
            const img = document.createElement('img');
            img.src = reader.result;
            img.className = 'preview-img';
            previewContainer.appendChild(img);
        }
    }

    // Style Selection Events
    styleCards.forEach(card => {
        card.addEventListener('click', () => {
            if (stylesSelection.classList.contains('disabled')) return;

            styleCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            selectedStyle = card.getAttribute('data-style');
            
            checkState();
        });
    });

    // Main State Check
    function checkState() {
        // Habilita seleção de estilos se tiver pelo menos 1 foto (ideal: 5, mas flexibilizamos no UI)
        if (uploadedFiles.length >= 5) {
            stylesSelection.classList.remove('disabled');
        } else if (uploadedFiles.length > 0) {
             stylesSelection.classList.remove('disabled'); // Allow selection even with 1 photo for testing
        }

        // Habilita checkout se tiver fotos e estilo selecionado
        if (uploadedFiles.length >= 1 && selectedStyle) {
            checkoutActions.classList.remove('disabled');
        } else {
            checkoutActions.classList.add('disabled');
        }
    }

    // Continue Action (Mock for MVP)
    btnContinue.addEventListener('click', () => {
        if (uploadedFiles.length < 5) {
            alert(`Você enviou ${uploadedFiles.length} fotos. Recomendamos enviar pelo menos 5 para um bom resultado, mas vamos continuar para o teste.`);
        }
        
        // Aqui seria a integração com backend/pagamento
        alert(`Processando pedido!\nEstilo: ${selectedStyle}\nFotos: ${uploadedFiles.length}\nRedirecionando para o pagamento...`);
        // window.location.href = '/checkout';
    });
});