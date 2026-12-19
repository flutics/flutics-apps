import type { EntityId } from './dolibarr';

const CUSTOMERS = `Id;Name;Nome alternativo;Código de Cliente;Endereço;CEP;Município;Estado/Província;Country;Código do país;Phone;E-mail;ID profissional 1;
101;Comercial Aurora Ltda;Aurora;CLI-AUR;Rua das Flores, 100;01310-200;São Paulo;SP;Brazil;BR;1133334444;compras@aurora.example;12.345.678/0001-90;
102;Distribuidora Horizonte;Horizonte;CLI-HOR;Av. Brasil, 500;20040-020;Rio de Janeiro;RJ;Brazil;BR;2133335555;financeiro@horizonte.example;98.765.432/0001-11;
103;Indústria Minas Gerais SA;IMG;CLI-MG;Rua Industrial, 50;30130-100;Belo Horizonte;MG;Brazil;BR;3133336666;logistica@img.example;11.222.333/0001-44;`;

const CONTACTS = `ID do contato;Sobrenome;Primeiro nome;Cargo;EMail;Phone;Mobile;ID da empresa;Company name;
201;Compras;Central;Analista de compras;compras@aurora.example;1133334444;11988887777;101;Comercial Aurora Ltda;
202;Financeiro;Central;Coordenador financeiro;financeiro@horizonte.example;2133335555;21988886666;102;Distribuidora Horizonte;
203;Logística;Central;Supervisor de expedição;logistica@img.example;3133336666;31988885555;103;Indústria Minas Gerais SA;`;

const PRODUCTS = `Id;Ref.;Label;Type;Preço Unit. (liq.);Preço Unit. Total;
301;SKU-AUR-01;Painel LED 40W;0;1.234,56;1.234,56;
302;SKU-HOR-02;Cabo flexível 10m;0;89,90;89,90;
303;SKU-MG-03;Motor trifásico 5CV;0;4.567,89;4.567,89;`;

const INVOICES = `ID da empresa;Company name;ID fatura;Ref. fatura;Invoice date;Data Vencimento;Total (sem imposto);Total;Total do ICMS;Pago completamente;Status da fatura;
101;Comercial Aurora Ltda;401;FAT-2024-001;15/03/2024;15/04/2024;1.000,00;1.100,00;100,00;0;1;
102;Distribuidora Horizonte;402;FAT-2024-002;20/03/2024;20/04/2024;2.500,00;2.750,00;250,00;1;2;
103;Indústria Minas Gerais SA;403;FAT-2024-003;25/03/2024;25/04/2024;500,00;550,00;50,00;0;1;`;

const PAYMENTS = `ID da empresa;Company name;ID fatura;Ref. fatura;Total;Paid completely;Status da fatura;ID pagamento;Ref. do pagamento;Valor Pagamento;Valor do pagamento distribuído na fatura;Date of payment;Forma de pagamento (etiqueta);
101;Comercial Aurora Ltda;401;FAT-2024-001;1.100,00;0;1;501;PG-2024-001;550,00;550,00;10/04/2024;PIX;
102;Distribuidora Horizonte;402;FAT-2024-002;2.750,00;1;2;502;PG-2024-002;2.750,00;2.750,00;28/03/2024;Transferência;
103;Indústria Minas Gerais SA;403;FAT-2024-003;550,00;0;1;503;PG-2024-003;550,00;550,00;05/04/2024;Boleto;`;

const BY_ENTITY: Record<EntityId, string> = {
  customers: CUSTOMERS,
  contacts: CONTACTS,
  products: PRODUCTS,
  invoices: INVOICES,
  payments: PAYMENTS,
};

export function templateCsv(entity: EntityId): string {
  return BY_ENTITY[entity];
}