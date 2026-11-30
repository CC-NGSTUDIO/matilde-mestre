window.SITE = {
  nome: "Matilde Mestre",

  whatsapp: {
    numero: "351935247375", // só dígitos, com DDI (Portugal)
    mensagem: "Olá, tudo bem? Vim pelo site e gostaria de elevar o nível da minha marca, criando um design.",
  },

  contato: {
    // Só usado se web3formsChave estiver vazio (FormSubmit). Fica vazio no repositório público para não expor o e-mail.
    email: "",
    // Opcional: chave do Web3Forms (https://web3forms.com). Se vazio, usa FormSubmit.
    web3formsChave: "985e4e15-0a35-4f63-988a-900e07a56e77",
    assunto: "Novo contato pelo site Matilde Mestre",
  },

  frames: {
    // Otimizado em 30/11/2026: PC 120 quadros 1600x900; celular 80 quadros 720x960 (recorte em pé)
    desktop: { total: 120, padrao: "assets/frames/desktop/f_{n}.webp" },
    mobile: { total: 80, padrao: "assets/frames/mobile/f_{n}.webp" },
  },
};
