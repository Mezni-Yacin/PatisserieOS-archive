import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import './BusinessOwnerPages.css';

const MODULES = {
  orders: {
    title: 'Commandes',
    description: 'Suivez les commandes clients et leur progression.',
    endpoint: '/sales/orders/',
    columns: [
      ['order_number', 'Commande'],
      ['customer_email', 'Client'],
      ['branch_code', 'Succursale'],
      ['order_type', 'Type'],
      ['status', 'Statut'],
      ['payment_status', 'Paiement'],
      ['grand_total', 'Total', 'money'],
      ['created_at', 'Créée le', 'date'],
    ],
    actions: [
      { label: 'Confirmer', endpoint: 'confirm', when: (row) => row.status === 'pending' },
      {
        label: 'Annuler',
        endpoint: 'cancel',
        when: (row) => !['delivered', 'cancelled'].includes(row.status),
        fields: [{ name: 'reason', label: 'Motif d’annulation', type: 'textarea', required: true }],
      },
    ],
  },
  carts: {
    title: 'Paniers clients',
    description: 'Consultez les paniers en cours avant leur conversion en commande.',
    endpoint: '/sales/carts/',
    columns: [
      ['customer_email', 'Client'],
      ['branch_code', 'Succursale'],
      ['items_count', 'Articles'],
      ['expires_at', 'Expire le', 'date'],
      ['created_at', 'Créé le', 'date'],
    ],
  },
  pos: {
    title: 'Ventes POS',
    description: 'Consultez les ventes réalisées en caisse.',
    endpoint: '/sales/pos-sales/',
    columns: [
      ['sale_number', 'Vente'],
      ['branch_code', 'Succursale'],
      ['grand_total', 'Total', 'money'],
      ['payment_method', 'Paiement'],
      ['created_at', 'Date', 'date'],
    ],
  },
  cash: {
    title: 'Caisses et sessions',
    description: 'Consultez les caisses et leurs sessions d’ouverture.',
    endpoint: '/sales/cash-sessions/',
    columns: [
      ['cash_register_code', 'Caisse'],
      ['branch_code', 'Succursale'],
      ['opened_by_email', 'Ouverte par'],
      ['status', 'Statut'],
      ['opened_at', 'Ouverte le', 'date'],
      ['closed_at', 'Fermée le', 'date'],
    ],
    actions: [
      {
        label: 'Clôturer',
        endpoint: 'close',
        when: (row) => row.status === 'open',
        fields: [
          { name: 'actual_closing_balance', label: 'Solde réel à la clôture (TND)', type: 'number', required: true, min: '0', step: '0.001' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ],
      },
    ],
  },
  'cash-registers': {
    title: 'Configuration des caisses',
    description: 'Consultez les caisses et leur rattachement aux succursales.',
    endpoint: '/sales/cash-registers/',
    columns: [
      ['code', 'Code'],
      ['name', 'Caisse'],
      ['branch_code', 'Succursale'],
      ['hardware_id', 'Terminal'],
      ['sessions_count', 'Sessions'],
      ['is_active', 'Active', 'boolean'],
    ],
    formFields: [
      { name: 'branch', label: 'Succursale', type: 'relation', required: true, endpoint: '/ops/branches/', optionLabel: 'code' },
      { name: 'name', label: 'Nom de la caisse', required: true },
      { name: 'code', label: 'Code', required: true },
      { name: 'hardware_id', label: 'Identifiant matériel' },
      { name: 'is_active', label: 'Active', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
    actions: [
      {
        label: 'Ouvrir une session',
        endpoint: 'open-session',
        when: (row) => row.is_active,
        fields: [
          { name: 'opening_balance', label: 'Fond de caisse initial (TND)', type: 'number', min: '0', step: '0.001', defaultValue: '0' },
        ],
      },
    ],
  },
  products: {
    title: 'Produits',
    description: 'Consultez le catalogue et l’état de publication des produits.',
    endpoint: '/catalog/products/',
    columns: [
      ['name', 'Produit'],
      ['sku', 'Référence'],
      ['category_name', 'Catégorie'],
      ['base_price', 'Prix', 'money'],
      ['is_available_online', 'En ligne', 'boolean'],
      ['is_available_pos', 'En caisse', 'boolean'],
      ['is_active', 'Actif', 'boolean'],
    ],
    actions: [
      { label: 'Publier en ligne', endpoint: 'publish', when: (row) => row.is_active && !row.is_available_online },
      { label: 'Dépublier', endpoint: 'unpublish', when: (row) => row.is_available_online },
    ],
    formFields: [
      { name: 'category', label: 'Catégorie', type: 'relation', required: true, endpoint: '/catalog/categories/', optionLabel: 'name' },
      { name: 'name', label: 'Nom du produit', type: 'localized', required: true },
      { name: 'slug', label: 'Identifiant URL', required: true },
      { name: 'sku', label: 'Référence SKU' },
      { name: 'product_type', label: 'Type', type: 'select', required: true, defaultValue: 'standard', options: [['standard', 'Produit standard'], ['custom_cake', 'Gâteau personnalisable'], ['box_pack', 'Coffret / assortiment']] },
      { name: 'base_price', label: 'Prix de base (TND)', type: 'number', required: true, step: '0.001' },
      { name: 'tax_rate', label: 'TVA (%)', type: 'number', defaultValue: '19', step: '0.01' },
      { name: 'preparation_time_minutes', label: 'Préparation (minutes)', type: 'number', defaultValue: '30' },
      { name: 'is_customizable', label: 'Personnalisable', type: 'checkbox' },
      { name: 'is_available_online', label: 'Disponible en ligne', type: 'checkbox', defaultValue: true },
      { name: 'is_available_pos', label: 'Disponible en caisse', type: 'checkbox', defaultValue: true },
      { name: 'is_featured', label: 'Produit vedette', type: 'checkbox' },
      { name: 'is_active', label: 'Actif', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  categories: {
    title: 'Catégories',
    description: 'Organisez les familles de produits de votre pâtisserie.',
    endpoint: '/catalog/categories/',
    columns: [
      ['name', 'Catégorie'],
      ['slug', 'Identifiant'],
      ['children_count', 'Sous-catégories'],
      ['sort_order', 'Ordre'],
      ['is_active', 'Active', 'boolean'],
    ],
    formFields: [
      { name: 'name', label: 'Nom de la catégorie', type: 'localized', required: true },
      { name: 'slug', label: 'Identifiant URL', required: true },
      { name: 'sort_order', label: 'Ordre d’affichage', type: 'number', defaultValue: '0' },
      { name: 'is_active', label: 'Active', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  variants: {
    title: 'Variantes',
    description: 'Consultez les déclinaisons et prix des produits.',
    endpoint: '/catalog/variants/',
    columns: [
      ['name', 'Variante'],
      ['sku', 'Référence'],
      ['product_slug', 'Produit'],
      ['price', 'Prix', 'money'],
      ['is_default', 'Par défaut', 'boolean'],
      ['is_active', 'Active', 'boolean'],
    ],
    formFields: [
      { name: 'product', label: 'Produit', type: 'relation', required: true, endpoint: '/catalog/products/', optionLabel: 'name' },
      { name: 'sku', label: 'Référence', required: true },
      { name: 'name', label: 'Nom', type: 'localized', required: true },
      { name: 'price', label: 'Prix (TND)', type: 'number', required: true, step: '0.001' },
      { name: 'cost_price', label: 'Coût (TND)', type: 'number', step: '0.001' },
      { name: 'weight_grams', label: 'Poids (grammes)', type: 'number' },
      { name: 'servings', label: 'Nombre de parts', type: 'number' },
      { name: 'is_default', label: 'Variante par défaut', type: 'checkbox' },
      { name: 'is_active', label: 'Active', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  ingredients: {
    title: 'Ingrédients',
    description: 'Suivez les ingrédients, leurs coûts et leur disponibilité.',
    endpoint: '/catalog/ingredients/',
    columns: [
      ['sku', 'Référence'],
      ['name', 'Ingrédient'],
      ['unit', 'Unité'],
      ['average_unit_cost', 'Coût unitaire', 'money'],
      ['is_active', 'Actif', 'boolean'],
    ],
    formFields: [
      { name: 'sku', label: 'Référence SKU', required: true },
      { name: 'name', label: 'Nom de l’ingrédient', type: 'localized', required: true },
      { name: 'unit', label: 'Unité de mesure', required: true },
      { name: 'average_unit_cost', label: 'Coût unitaire moyen (TND)', type: 'number', required: true, step: '0.001' },
      { name: 'shelf_life_days', label: 'Durée de conservation (jours)', type: 'number' },
      { name: 'is_active', label: 'Actif', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  customizations: {
    title: 'Personnalisation des produits',
    description: 'Consultez les options de personnalisation disponibles.',
    endpoint: '/catalog/customizations/',
    columns: [
      ['name', 'Option'],
      ['input_type', 'Type'],
      ['is_required', 'Obligatoire', 'boolean'],
      ['is_active', 'Active', 'boolean'],
    ],
  },
  inventory: {
    title: 'Stock',
    description: 'Surveillez les quantités disponibles par succursale.',
    endpoint: '/ops/inventory-items/',
    columns: [
      ['ingredient_sku', 'Ingrédient'],
      ['ingredient_name', 'Nom'],
      ['branch_code', 'Succursale'],
      ['quantity_on_hand', 'Quantité'],
      ['reserved_quantity', 'Réservée'],
      ['reorder_level', 'Seuil d’alerte'],
      ['expiry_date', 'Expiration', 'date'],
      ['created_at', 'Créé le', 'date'],
    ],
    formFields: [
      { name: 'branch', label: 'Succursale', type: 'relation', required: true, endpoint: '/ops/branches/', optionLabel: 'code' },
      { name: 'ingredient', label: 'Ingrédient', type: 'relation', required: true, endpoint: '/catalog/ingredients/', optionLabel: 'name' },
      { name: 'reorder_level', label: 'Seuil de réapprovisionnement', type: 'number', defaultValue: '0', min: '0', step: '0.001' },
      { name: 'unit_cost', label: 'Coût unitaire (TND)', type: 'number', defaultValue: '0', min: '0', step: '0.001' },
      { name: 'lot_number', label: 'Numéro de lot' },
      { name: 'expiry_date', label: 'Date d’expiration', type: 'date' },
    ],
    actions: [
      {
        label: 'Ajuster',
        endpoint: 'adjust',
        when: () => true,
        fields: [
          { name: 'new_quantity', label: 'Nouvelle quantité', type: 'number', required: true, min: '0', step: '0.001' },
          { name: 'reason', label: 'Motif', type: 'textarea', required: true },
        ],
      },
      {
        label: 'Déclarer une perte',
        endpoint: 'waste',
        when: (row) => Number(row.quantity_on_hand) > 0,
        fields: [
          { name: 'quantity', label: 'Quantité perdue', type: 'number', required: true, min: '0.001', step: '0.001' },
          { name: 'reason', label: 'Motif', type: 'textarea', required: true },
        ],
      },
    ],
  },
  movements: {
    title: 'Mouvements de stock',
    description: 'Consultez l’historique des entrées, sorties et ajustements.',
    endpoint: '/ops/stock-movements/',
    columns: [
      ['movement_type', 'Mouvement'],
      ['ingredient_sku', 'Ingrédient'],
      ['quantity_delta', 'Variation'],
      ['balance_after', 'Solde après'],
      ['created_at', 'Date', 'date'],
    ],
  },
  recipes: {
    title: 'Recettes',
    description: 'Consultez les recettes et leurs produits associés.',
    endpoint: '/ops/recipes/',
    columns: [
      ['name', 'Recette'],
      ['product_slug', 'Produit'],
      ['variant_sku', 'Variante'],
      ['is_active', 'Active', 'boolean'],
    ],
    formFields: [
      { name: 'product', label: 'Produit', type: 'relation', required: true, endpoint: '/catalog/products/', optionLabel: 'name' },
      { name: 'variant', label: 'Variante (facultatif)', type: 'relation', endpoint: '/catalog/variants/', optionLabel: 'sku' },
      { name: 'name', label: 'Nom de la recette', required: true },
      { name: 'yield_quantity', label: 'Rendement', type: 'number', required: true, min: '0.001', step: '0.001', defaultValue: '1.000' },
      { name: 'is_active', label: 'Active', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  'recipe-items': {
    title: 'Composition des recettes',
    description: 'Associez les ingrédients et leurs quantités aux fiches techniques.',
    endpoint: '/ops/recipe-items/',
    columns: [
      ['recipe_name', 'Recette'],
      ['ingredient_sku', 'Ingrédient'],
      ['quantity', 'Quantité'],
      ['created_at', 'Ajouté le', 'date'],
    ],
    formFields: [
      { name: 'recipe', label: 'Recette', type: 'relation', required: true, endpoint: '/ops/recipes/', optionLabel: 'name' },
      { name: 'ingredient', label: 'Ingrédient', type: 'relation', required: true, endpoint: '/catalog/ingredients/', optionLabel: 'name' },
      { name: 'quantity', label: 'Quantité par rendement', type: 'number', required: true, min: '0.001', step: '0.001' },
    ],
    deletable: true,
  },
  suppliers: {
    title: 'Fournisseurs',
    description: 'Retrouvez les coordonnées et conditions fournisseurs.',
    endpoint: '/ops/suppliers/',
    columns: [
      ['name', 'Fournisseur'],
      ['contact_name', 'Contact'],
      ['phone', 'Téléphone'],
      ['email', 'Email'],
      ['payment_terms_days', 'Délai de paiement'],
      ['is_active', 'Actif', 'boolean'],
    ],
    formFields: [
      { name: 'name', label: 'Nom du fournisseur', required: true },
      { name: 'contact_name', label: 'Nom du contact' },
      { name: 'phone', label: 'Téléphone', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'tax_id', label: 'Matricule fiscal' },
      { name: 'governorate', label: 'Gouvernorat' },
      { name: 'address', label: 'Adresse', type: 'textarea' },
      { name: 'payment_terms_days', label: 'Délai de paiement (jours)', type: 'number', defaultValue: '0' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      { name: 'is_active', label: 'Actif', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  purchases: {
    title: 'Achats',
    description: 'Suivez les commandes fournisseurs et leur réception.',
    endpoint: '/ops/purchases/',
    columns: [
      ['purchase_number', 'Achat'],
      ['supplier_name', 'Fournisseur'],
      ['branch_code', 'Succursale'],
      ['status', 'Statut'],
      ['total_amount', 'Montant', 'money'],
      ['created_at', 'Créé le', 'date'],
    ],
    actions: [
      {
        label: 'Commander',
        endpoint: 'order',
        when: (row) => row.status === 'draft',
      },
      {
        label: 'Annuler',
        endpoint: 'cancel',
        when: (row) => ['draft', 'ordered', 'partially_received'].includes(row.status),
        fields: [{ name: 'reason', label: 'Motif', type: 'textarea' }],
      },
      {
        label: 'Réceptionner',
        endpoint: 'receive',
        when: (row) => ['ordered', 'partially_received'].includes(row.status),
      },
    ],
    formFields: [
      { name: 'supplier', label: 'Fournisseur', type: 'relation', required: true, endpoint: '/ops/suppliers/', optionLabel: 'name' },
      { name: 'branch', label: 'Succursale', type: 'relation', required: true, endpoint: '/ops/branches/', optionLabel: 'code' },
      { name: 'purchase_number', label: 'Numéro de bon', required: true },
      { name: 'order_date', label: 'Date de commande', type: 'date', required: true },
      { name: 'expected_date', label: 'Date prévue', type: 'date' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
    createOnly: true,
  },
  'purchase-items': {
    title: 'Lignes d’achat',
    description: 'Ajoutez des ingrédients aux bons encore en brouillon.',
    endpoint: '/ops/purchase-items/',
    columns: [
      ['purchase_number', 'Bon d’achat'],
      ['ingredient_sku', 'Ingrédient'],
      ['quantity_ordered', 'Commandée'],
      ['quantity_received', 'Reçue'],
      ['unit_cost', 'Coût unitaire', 'money'],
      ['total_cost', 'Total', 'money'],
    ],
    formFields: [
      { name: 'purchase', label: 'Bon d’achat', type: 'relation', required: true, endpoint: '/ops/purchases/', optionLabel: 'purchase_number' },
      { name: 'ingredient', label: 'Ingrédient', type: 'relation', required: true, endpoint: '/catalog/ingredients/', optionLabel: 'name' },
      { name: 'quantity_ordered', label: 'Quantité commandée', type: 'number', required: true, min: '0.001', step: '0.001' },
      { name: 'unit_cost', label: 'Coût unitaire (TND)', type: 'number', required: true, min: '0', step: '0.001' },
      { name: 'lot_number', label: 'Numéro de lot' },
      { name: 'expiry_date', label: 'Date d’expiration', type: 'date' },
    ],
    deletable: true,
  },
  deliveries: {
    title: 'Livraisons',
    description: 'Suivez les livraisons et leur statut opérationnel.',
    endpoint: '/ops/deliveries/',
    columns: [
      ['order_number', 'Commande'],
      ['driver_email', 'Livreur'],
      ['branch_code', 'Succursale'],
      ['status', 'Statut'],
      ['assigned_at', 'Assignée le', 'date'],
      ['delivered_at', 'Livrée le', 'date'],
    ],
    actions: [
      { label: 'Récupérer', endpoint: 'pick-up', when: (row) => row.status === 'assigned' },
      { label: 'Démarrer', endpoint: 'start', when: (row) => row.status === 'picked_up' },
      {
        label: 'Marquer livrée',
        endpoint: 'deliver',
        when: (row) => row.status === 'in_transit',
        fields: [
          { name: 'cod_amount_collected', label: 'Montant encaissé (TND)', type: 'number', min: '0', step: '0.001' },
        ],
      },
      {
        label: 'Échec de livraison',
        endpoint: 'fail',
        when: (row) => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(row.status),
        fields: [{ name: 'failure_reason', label: 'Motif de l’échec', type: 'textarea', required: true }],
      },
    ],
  },
  production: {
    title: 'Production',
    description: 'Consultez les tâches et le planning de production.',
    endpoint: '/ops/production-tasks/',
    columns: [
      ['order_number', 'Commande'],
      ['product_name', 'Produit'],
      ['status', 'Statut'],
      ['priority', 'Priorité'],
      ['due_at', 'Échéance', 'date'],
    ],
  },
  customers: {
    title: 'Clients',
    description: 'Consultez les profils et l’activité de vos clients.',
    endpoint: '/crm/customers/',
    columns: [
      ['first_name', 'Prénom'],
      ['last_name', 'Nom'],
      ['email', 'Email'],
      ['phone', 'Téléphone'],
      ['orders_count', 'Commandes'],
      ['total_spent', 'Dépenses', 'money'],
      ['is_active', 'Actif', 'boolean'],
    ],
    formFields: [
      { name: 'first_name', label: 'Prénom', required: true },
      { name: 'last_name', label: 'Nom', required: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Téléphone', required: true },
      { name: 'birth_date', label: 'Date de naissance', type: 'date' },
      { name: 'tax_id', label: 'Matricule fiscal' },
      { name: 'accepts_marketing', label: 'Accepte les communications marketing', type: 'checkbox' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      { name: 'is_active', label: 'Actif', type: 'checkbox', defaultValue: true },
    ],
    deletable: true,
  },
  promotions: {
    title: 'Promotions',
    description: 'Suivez les offres promotionnelles de votre boutique.',
    endpoint: '/marketing/promotions/',
    columns: [
      ['name', 'Promotion'],
      ['discount_type', 'Type'],
      ['discount_value', 'Remise'],
      ['starts_at', 'Début', 'date'],
      ['ends_at', 'Fin', 'date'],
      ['is_currently_active', 'En cours', 'boolean'],
    ],
  },
  coupons: {
    title: 'Codes promotionnels',
    description: 'Consultez les codes et leur utilisation.',
    endpoint: '/marketing/coupons/',
    columns: [
      ['code', 'Code'],
      ['discount_type', 'Type'],
      ['discount_value', 'Remise'],
      ['used_count', 'Utilisations'],
      ['is_active', 'Actif', 'boolean'],
    ],
  },
  loyalty: {
    title: 'Fidélité',
    description: 'Consultez les comptes fidélité et les soldes de points.',
    endpoint: '/marketing/loyalty-accounts/',
    columns: [
      ['customer_name', 'Client'],
      ['tier', 'Niveau'],
      ['points_balance', 'Points disponibles'],
      ['lifetime_points', 'Points cumulés'],
      ['created_at', 'Inscrit le', 'date'],
    ],
  },
  'loyalty-programs': {
    title: 'Programme de fidélité',
    description: 'Configurez les règles de cumul et d’utilisation des points.',
    endpoint: '/marketing/loyalty-programs/',
    columns: [
      ['name', 'Programme'],
      ['points_per_tnd', 'Points par TND'],
      ['tnd_per_point', 'Valeur du point'],
      ['min_redeem_points', 'Minimum de points'],
      ['is_active', 'Actif', 'boolean'],
    ],
    formFields: [
      { name: 'name', label: 'Nom du programme', type: 'localized', required: true },
      { name: 'points_per_tnd', label: 'Points par TND dépensé', type: 'number', required: true, step: '0.001', defaultValue: '1' },
      { name: 'tnd_per_point', label: 'Valeur d’un point (TND)', type: 'number', required: true, step: '0.001', defaultValue: '0.100' },
      { name: 'min_redeem_points', label: 'Minimum de points à utiliser', type: 'number', required: true, defaultValue: '100' },
      { name: 'is_active', label: 'Actif', type: 'checkbox', defaultValue: true },
    ],
  },
  'loyalty-transactions': {
    title: 'Historique fidélité',
    description: 'Consultez les points gagnés et utilisés par vos clients.',
    endpoint: '/marketing/loyalty-transactions/',
    columns: [
      ['account_customer_email', 'Client'],
      ['transaction_type', 'Opération'],
      ['points_delta', 'Points'],
      ['balance_after', 'Solde après'],
      ['order_number', 'Commande'],
      ['created_at', 'Date', 'date'],
    ],
  },
  reviews: {
    title: 'Avis clients',
    description: 'Consultez les évaluations et retours clients.',
    endpoint: '/support/reviews/',
    columns: [
      ['customer_name', 'Client'],
      ['product_name', 'Produit'],
      ['rating', 'Note'],
      ['title', 'Titre'],
      ['is_approved', 'Approuvé', 'boolean'],
      ['created_at', 'Publié le', 'date'],
    ],
  },
  notifications: {
    title: 'Notifications',
    description: 'Consultez les notifications reçues par votre compte.',
    endpoint: '/support/notifications/',
    columns: [
      ['title', 'Notification'],
      ['channel', 'Canal'],
      ['event_type', 'Événement'],
      ['is_read', 'Lue', 'boolean'],
      ['created_at', 'Reçue le', 'date'],
    ],
    actions: [
      { label: 'Marquer comme lue', endpoint: 'mark-read', when: (row) => !row.is_read },
    ],
  },
  qr: {
    title: 'Codes QR',
    description: 'Consultez les QR codes et leur activité.',
    endpoint: '/marketing/qr-codes/',
    columns: [
      ['label', 'Libellé'],
      ['qr_type', 'Type'],
      ['branch_code', 'Succursale'],
      ['scan_count', 'Scans'],
      ['is_active', 'Actif', 'boolean'],
    ],
  },
  payments: {
    title: 'Paiements',
    description: 'Consultez les paiements enregistrés pour votre entreprise.',
    endpoint: '/finance/payments/',
    columns: [
      ['reference', 'Référence'],
      ['order_number', 'Commande'],
      ['amount', 'Montant', 'money'],
      ['method', 'Mode'],
      ['status', 'Statut'],
      ['created_at', 'Date', 'date'],
    ],
  },
  refunds: {
    title: 'Remboursements',
    description: 'Suivez les demandes et traitements de remboursement.',
    endpoint: '/finance/refunds/',
    columns: [
      ['payment_reference', 'Paiement'],
      ['amount', 'Montant', 'money'],
      ['reason', 'Motif'],
      ['status', 'Statut'],
      ['created_at', 'Demandé le', 'date'],
    ],
  },
  invoices: {
    title: 'Factures',
    description: 'Consultez les factures émises et leur statut.',
    endpoint: '/finance/invoices/',
    columns: [
      ['invoice_number', 'Facture'],
      ['customer_name', 'Client'],
      ['status', 'Statut'],
      ['total_ttc', 'Total TTC', 'money'],
      ['issued_at', 'Émise le', 'date'],
    ],
  },
  subscription: {
    title: 'Abonnement',
    description: 'Consultez l’abonnement SaaS de votre entreprise.',
    endpoint: '/saas/subscriptions/',
    columns: [
      ['plan_code', 'Offre'],
      ['status', 'Statut'],
      ['billing_cycle', 'Période'],
      ['current_period_end', 'Renouvellement', 'date'],
    ],
  },
  support: {
    title: 'Support',
    description: 'Suivez les demandes d’assistance de votre entreprise.',
    endpoint: '/support/tickets/',
    columns: [
      ['ticket_number', 'Ticket'],
      ['subject', 'Sujet'],
      ['category', 'Catégorie'],
      ['priority', 'Priorité'],
      ['status', 'Statut'],
      ['last_message_at', 'Dernière activité', 'date'],
    ],
  },
  analytics: {
    title: 'Analyses',
    description: 'Consultez les indicateurs journaliers de votre activité.',
    endpoint: '/analytics/daily-branch-metrics/',
    columns: [
      ['date', 'Date', 'date'],
      ['branch_code', 'Succursale'],
      ['orders_count', 'Commandes'],
      ['pos_sales_count', 'Ventes POS'],
      ['gross_revenue', 'Chiffre d’affaires', 'money'],
      ['average_basket', 'Panier moyen', 'money'],
    ],
  },
  reports: {
    title: 'Rapports',
    description: 'Consultez les rapports générés pour votre entreprise.',
    endpoint: '/reports/report-exports/',
    columns: [
      ['report_type', 'Rapport'],
      ['status', 'Statut'],
      ['export_format', 'Format'],
      ['period_start', 'Du', 'date'],
      ['period_end', 'Au', 'date'],
      ['created_at', 'Demandé le', 'date'],
    ],
  },
  audit: {
    title: 'Journal d’activité',
    description: 'Consultez l’historique des actions sur votre entreprise.',
    endpoint: '/audit/audit-logs/',
    columns: [
      ['action', 'Action'],
      ['entity_type', 'Élément'],
      ['actor_email', 'Utilisateur'],
      ['severity', 'Sévérité'],
      ['created_at', 'Date', 'date'],
    ],
  },
};

const QUICK_LINKS = [
  { to: '/owner/orders', label: 'Voir les commandes', icon: '↗' },
  { to: '/owner/products', label: 'Gérer le catalogue', icon: '✦' },
  { to: '/owner/inventory', label: 'Contrôler le stock', icon: '▤' },
  { to: '/owner/customers', label: 'Consulter les clients', icon: '♙' },
];

const unwrap = (response) => response?.results || response || [];

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function displayValue(value, format, currency = 'TND') {
  if (value === null || value === undefined || value === '') return '—';
  if (format === 'money') {
    return new Intl.NumberFormat('fr-TN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 3,
    }).format(Number(value));
  }
  if (format === 'date') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? String(value)
      : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(parsed);
  }
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  if (typeof value === 'object') {
    return value.fr || value.en || value.ar || value.code || '—';
  }
  return String(value);
}

function errorText(error, fallback) {
  return (
    error.response?.data?.detail ||
    error.response?.data?.error ||
    fallback
  );
}

function createFormValues(fields, record = {}) {
  return fields.reduce((values, field) => {
    if (field.type === 'localized') {
      values[field.name] = record[field.name] || { fr: '', ar: '', en: '' };
    } else if (field.type === 'checkbox') {
      values[field.name] = record[field.name] ?? Boolean(field.defaultValue);
    } else {
      values[field.name] = record[field.name] ?? field.defaultValue ?? '';
    }
    return values;
  }, {});
}

function buildPayload(fields, values) {
  return fields.reduce((payload, field) => {
    const value = values[field.name];
    if (field.type === 'checkbox') {
      payload[field.name] = Boolean(value);
    } else if (field.type === 'localized') {
      payload[field.name] = Object.fromEntries(
        Object.entries(value || {}).filter(([, translation]) =>
          String(translation).trim()
        )
      );
    } else if (value === '' || value === null || value === undefined) {
      if (field.required) payload[field.name] = value;
      else if (field.type === 'date') payload[field.name] = null;
      else if (field.type !== 'number') payload[field.name] = '';
    } else {
      payload[field.name] = field.type === 'number' ? Number(value) : value;
    }
    return payload;
  }, {});
}

function validationMessage(error) {
  const data = error.response?.data;
  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([field, messages]) => {
        const message = Array.isArray(messages) ? messages.join(' ') : messages;
        return `${field}: ${message}`;
      })
      .join(' ');
  }
  return errorText(error, 'La demande a échoué.');
}

export function BusinessOwnerDashboard() {
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [branches, setBranches] = useState([]);
  const [dailyMetrics, setDailyMetrics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let active = true;
    const params = {
      date_from: localDate(-29),
      date_to: localDate(),
      page_size: 8,
    };
    const requests = [
      api.get('/analytics/daily-branch-metrics/summary/', { params }),
      api.get('/sales/orders/', { params: { page_size: 8 } }),
      api.get('/ops/branches/', { params: { page_size: 100 } }),
      api.get('/analytics/daily-branch-metrics/', { params }),
    ];

    Promise.allSettled(requests).then((results) => {
      if (!active) return;
      const nextErrors = [];
      if (results[0].status === 'fulfilled') {
        setSummary(results[0].value.data);
      } else {
        nextErrors.push('indicateurs');
      }
      if (results[1].status === 'fulfilled') {
        setOrders(unwrap(results[1].value.data));
      } else {
        nextErrors.push('commandes récentes');
      }
      if (results[2].status === 'fulfilled') {
        setBranches(unwrap(results[2].value.data));
      } else {
        nextErrors.push('succursales');
      }
      if (results[3].status === 'fulfilled') {
        setDailyMetrics(unwrap(results[3].value.data));
      } else {
        nextErrors.push('évolution du chiffre d’affaires');
      }
      setErrors(nextErrors);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [currentTenant?.slug]);

  const currency = currentTenant?.default_currency || 'TND';
  const totals = summary?.totals || {};
  const activeBranches = branches.filter((branch) => branch.is_active).length;
  const chartValues = useMemo(() => {
    const byDate = new Map();
    dailyMetrics.forEach((metric) => {
      const key = metric.date;
      byDate.set(key, (byDate.get(key) || 0) + Number(metric.gross_revenue || 0));
    });
    return [...byDate.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .slice(-7);
  }, [dailyMetrics]);
  const maxRevenue = Math.max(...chartValues.map(([, value]) => value), 1);

  return (
    <div className="owner-dashboard">
      <section className="owner-hero">
        <div>
          <span className="owner-eyebrow">ESPACE PROPRIÉTAIRE</span>
          <h1>Bonjour{user?.first_name ? `, ${user.first_name}` : ''}</h1>
          <p>
            {currentTenant?.name || 'Votre entreprise'} · Voici le résumé de
            votre activité sur les 30 derniers jours.
          </p>
        </div>
        <div className="owner-hero-mark" aria-hidden="true">P</div>
      </section>

      {errors.length > 0 && (
        <div className="auth-error owner-error" role="alert">
          Certaines données n’ont pas pu être chargées : {errors.join(', ')}.
        </div>
      )}

      <div className="owner-kpis">
        <KpiCard
          label="Chiffre d’affaires"
          value={loading ? '…' : displayValue(totals.gross_revenue, 'money', currency)}
          detail="Commandes et ventes POS"
          icon="↗"
          tone="warm"
        />
        <KpiCard
          label="Transactions"
          value={loading ? '…' : totals.total_transactions ?? '—'}
          detail="Commandes et ventes en caisse"
          icon="▤"
          tone="blue"
        />
        <KpiCard
          label="Panier moyen"
          value={loading ? '…' : displayValue(totals.average_basket, 'money', currency)}
          detail="Sur la période sélectionnée"
          icon="◈"
          tone="green"
        />
        <KpiCard
          label="Clients acquis"
          value={loading ? '…' : totals.new_customers_count ?? '—'}
          detail={`${activeBranches} succursale(s) active(s)`}
          icon="♙"
          tone="gold"
        />
      </div>

      <div className="owner-dashboard-grid">
        <section className="card owner-panel owner-revenue">
          <div className="owner-panel-heading">
            <div>
              <span className="owner-eyebrow">PERFORMANCE</span>
              <h2>Évolution du chiffre d’affaires</h2>
            </div>
            <Link to="/owner/analytics">Analyses détaillées →</Link>
          </div>
          {loading ? (
            <div className="owner-empty">Chargement des indicateurs…</div>
          ) : chartValues.length ? (
            <div className="owner-chart" aria-label="Chiffre d’affaires journalier">
              {chartValues.map(([date, revenue]) => (
                <div className="owner-chart-column" key={date} title={`${date} : ${displayValue(revenue, 'money', currency)}`}>
                  <div className="owner-chart-bar-wrap">
                    <div
                      className="owner-chart-bar"
                      style={{ height: `${Math.max((revenue / maxRevenue) * 100, 3)}%` }}
                    />
                  </div>
                  <span>{new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' }).format(new Date(`${date}T12:00:00`))}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="owner-empty">Aucune donnée analytique disponible pour cette période.</div>
          )}
        </section>

        <section className="card owner-panel owner-orders">
          <div className="owner-panel-heading">
            <div>
              <span className="owner-eyebrow">À SUIVRE</span>
              <h2>Commandes récentes</h2>
            </div>
            <Link to="/owner/orders">Tout voir →</Link>
          </div>
          {loading ? (
            <div className="owner-empty">Chargement des commandes…</div>
          ) : orders.length ? (
            <div className="owner-order-list">
              {orders.slice(0, 5).map((order) => (
                <Link className="owner-order-row" to="/owner/orders" key={order.id}>
                  <span className="owner-order-avatar">#{String(order.order_number || '').slice(-3)}</span>
                  <span className="owner-order-main">
                    <strong>{order.order_number}</strong>
                    <small>{order.customer_email || 'Client'} · {displayValue(order.created_at, 'date')}</small>
                  </span>
                  <span className={`owner-order-status status-${order.status || 'unknown'}`}>
                    {order.status || '—'}
                  </span>
                  <strong className="owner-order-total">{displayValue(order.grand_total, 'money', currency)}</strong>
                </Link>
              ))}
            </div>
          ) : (
            <div className="owner-empty">Aucune commande récente.</div>
          )}
        </section>
      </div>

      <section className="owner-quick-links">
        {QUICK_LINKS.map((item) => (
          <Link className="card owner-quick-link" to={item.to} key={item.to}>
            <span>{item.icon}</span>
            <strong>{item.label}</strong>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </section>
    </div>
  );
}

export function BusinessOwnerModulePage({
  eyebrow = 'ESPACE PROPRIÉTAIRE',
  hiddenDeleteModules = [],
  hiddenActions = [],
  moduleOverride,
} = {}) {
  const params = useParams();
  const module = moduleOverride || params.module;
  const config = MODULES[module];
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedModule, setLoadedModule] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formReady, setFormReady] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [formTarget, setFormTarget] = useState(null);
  const [formModule, setFormModule] = useState('');
  const [formValues, setFormValues] = useState({});
  const [formReferences, setFormReferences] = useState({});
  const [formError, setFormError] = useState('');
  const [actionFormOpen, setActionFormOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState(null);
  const [actionModule, setActionModule] = useState('');
  const [actionValues, setActionValues] = useState({});
  const { currentTenant } = useTenant();
  const currency = currentTenant?.default_currency || 'TND';
  const canDelete = Boolean(
    config?.deletable && !hiddenDeleteModules.includes(module)
  );

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    api.get(config.endpoint, { params: { page_size: 100 } })
      .then((response) => {
        if (!active) return;
        setRecords(unwrap(response.data));
        setError('');
        setActionError('');
        setLoadedModule(module);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(errorText(requestError, 'Impossible de charger ces données.'));
        setLoadedModule(module);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [config, module, refreshKey]);

  const filteredRecords = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('fr');
    if (!normalizedSearch) return records;
    return records.filter((record) =>
      JSON.stringify(record).toLocaleLowerCase('fr').includes(normalizedSearch)
    );
  }, [records, search]);

  const refresh = () => {
    setLoading(true);
    setError('');
    setActionError('');
    setRefreshKey((value) => value + 1);
  };
  const isLoading = loading || loadedModule !== module;
  const visibleError = loadedModule === module ? error : '';
  const visibleActionError = loadedModule === module ? actionError : '';
  const visibleSelected =
    selected?.module === module ? selected.record : null;

  const openForm = async (record = null) => {
    setFormOpen(true);
    setFormTarget(record);
    setFormModule(module);
    setFormError('');
    setFormReady(false);
    setFormLoading(true);
    try {
      const referenceFields = (config.formFields || []).filter(
        (field) => field.type === 'relation' && field.endpoint
      );
      const requests = [
        record
          ? api.get(`${config.endpoint}${record.id}/`)
          : Promise.resolve({ data: null }),
        ...referenceFields.map((field) =>
          api.get(field.endpoint, { params: { page_size: 100 } })
        ),
      ];
      const [detailResponse, ...referenceResponses] = await Promise.all(requests);
      const detail = detailResponse.data || record || {};
      setFormValues(createFormValues(config.formFields, detail));
      setFormReferences(
        Object.fromEntries(
          referenceFields.map((field, index) => [
            field.name,
            unwrap(referenceResponses[index].data),
          ])
        )
      );
      setFormReady(true);
    } catch (requestError) {
      setFormError(errorText(requestError, 'Impossible de préparer ce formulaire.'));
    } finally {
      setFormLoading(false);
    }
  };

  const submitForm = async (event) => {
    event.preventDefault();
    setFormSaving(true);
    setFormError('');
    try {
      const payload = buildPayload(config.formFields, formValues);
      if (formTarget) {
        await api.patch(`${config.endpoint}${formTarget.id}/`, payload);
      } else {
        await api.post(config.endpoint, payload);
      }
      setFormOpen(false);
      setFormTarget(null);
      refresh();
    } catch (requestError) {
      setFormError(validationMessage(requestError));
    } finally {
      setFormSaving(false);
    }
  };

  const deleteRecord = async (record) => {
    if (!window.confirm(`Supprimer cet élément de « ${config.title} » ?`)) return;
    setBusyId(record.id);
    setActionError('');
    try {
      await api.delete(`${config.endpoint}${record.id}/`);
      refresh();
    } catch (requestError) {
      setActionError(errorText(requestError, 'La suppression a échoué.'));
    } finally {
      setBusyId('');
    }
  };

  const runAction = async (record, action) => {
    if (action.endpoint === 'receive') {
      setBusyId(record.id);
      setActionError('');
      try {
        const response = await api.get(`${config.endpoint}${record.id}/`);
        setActionTarget({ record, action });
        setActionModule(module);
        setActionValues({
          items: (response.data.items || []).map((item) => ({
            id: item.id,
            ingredient_name: item.ingredient_name || item.ingredient_sku,
            quantity_ordered: item.quantity_ordered,
            quantity_received: item.quantity_received,
            quantity: '0.000',
            lot_number: item.lot_number || '',
            expiry_date: item.expiry_date || '',
          })),
        });
        setActionFormOpen(true);
      } catch (requestError) {
        setActionError(errorText(requestError, 'Impossible de préparer la réception.'));
      } finally {
        setBusyId('');
      }
      return;
    }

    if (action.fields) {
      setActionTarget({ record, action });
      setActionModule(module);
      setActionValues(createFormValues(action.fields));
      setActionError('');
      setActionFormOpen(true);
      return;
    }
    setBusyId(record.id);
    setActionError('');
    try {
      await api.post(`${config.endpoint}${record.id}/${action.endpoint}/`);
      refresh();
    } catch (requestError) {
      setActionError(errorText(requestError, 'Cette action n’a pas pu être effectuée.'));
    } finally {
      setBusyId('');
    }
  };

  const submitActionForm = async (event) => {
    event.preventDefault();
    if (!actionTarget || actionModule !== module) return;
    setBusyId(actionTarget.record.id);
    setActionError('');
    try {
      let payload;
      if (actionTarget.action.endpoint === 'receive') {
        const items = (actionValues.items || [])
          .filter((item) => Number(item.quantity) > 0)
          .map((item) => ({
            id: item.id,
            quantity: item.quantity,
            lot_number: item.lot_number,
            ...(item.expiry_date ? { expiry_date: item.expiry_date } : {}),
          }));
        if (items.length === 0) {
          setActionError('Saisissez une quantité reçue pour au moins un ingrédient.');
          setBusyId('');
          return;
        }
        payload = { items };
      } else {
        payload = buildPayload(actionTarget.action.fields, actionValues);
      }
      await api.post(
        `${config.endpoint}${actionTarget.record.id}/${actionTarget.action.endpoint}/`,
        payload
      );
      setActionFormOpen(false);
      setActionTarget(null);
      setActionModule('');
      refresh();
    } catch (requestError) {
      setActionError(validationMessage(requestError));
    } finally {
      setBusyId('');
    }
  };

  if (!config) {
    return (
      <div className="owner-module-page">
        <div className="auth-error" role="alert">Cette interface n’existe pas.</div>
        <Link className="btn btn-secondary" to="/dashboard">Retour au tableau de bord</Link>
      </div>
    );
  }

  return (
    <div className="owner-module-page">
      <div className="page-header">
        <div>
          <span className="owner-eyebrow">{eyebrow}</span>
          <h1 className="page-title">{config.title}</h1>
          <p className="page-subtitle">{config.description}</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={refresh} disabled={isLoading}>
          {isLoading ? 'Actualisation…' : 'Actualiser'}
        </button>
        {config.formFields && (
          <button className="btn btn-primary" type="button" onClick={() => openForm()}>
            + Ajouter
          </button>
        )}
      </div>

      {visibleActionError && <div className="auth-error owner-error" role="alert">{visibleActionError}</div>}
      {visibleError && (
        <div className="owner-error-block" role="alert">
          <p>{visibleError}</p>
          <button className="btn btn-secondary" type="button" onClick={refresh}>Réessayer</button>
        </div>
      )}

      <div className="owner-resource-toolbar">
        <label className="owner-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Rechercher dans ${config.title.toLocaleLowerCase('fr')}`}
            aria-label={`Rechercher dans ${config.title.toLocaleLowerCase('fr')}`}
          />
        </label>
        <span>{filteredRecords.length} résultat(s)</span>
      </div>

      {isLoading ? (
        <div className="owner-empty" role="status">Chargement des données…</div>
      ) : !visibleError && filteredRecords.length === 0 ? (
        <div className="owner-empty">
          {search ? 'Aucun résultat pour cette recherche.' : 'Aucune donnée disponible pour le moment.'}
        </div>
      ) : !visibleError && (
        <div className="card owner-table-wrap">
          <table className="owner-table">
            <thead>
              <tr>
                {config.columns.map(([, label]) => <th key={label}>{label}</th>)}
                <th>Fiche</th>
                {config.actions?.length > 0 && <th>Actions</th>}
                {((config.formFields && !config.createOnly) || canDelete) && <th>Gestion</th>}
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((record) => (
                <tr key={record.id}>
                  {config.columns.map(([key, , format]) => (
                    <td key={key}>
                      {key === 'status' ? (
                        <span className={`owner-status status-${record[key] || 'unknown'}`}>
                          {displayValue(record[key])}
                        </span>
                      ) : (
                        displayValue(record[key], format, currency)
                      )}
                    </td>
                  ))}
                  <td>
                    <button className="owner-text-button" type="button" onClick={() => setSelected({ module, record })}>
                      Détails
                    </button>
                  </td>
                  {config.actions?.length > 0 && (
                    <td>
                      <div className="owner-table-actions">
                        {config.actions.filter((action) =>
                          action.when(record) &&
                          !hiddenActions.includes(`${module}:${action.endpoint}`)
                        ).map((action) => (
                          <button
                            className="owner-text-button"
                            type="button"
                            key={action.endpoint}
                            disabled={busyId === record.id}
                            onClick={() => runAction(record, action)}
                          >
                            {busyId === record.id ? 'En cours…' : action.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  )}
                  {((config.formFields && !config.createOnly) || canDelete) && (
                    <td>
                      <div className="owner-table-actions">
                        {config.formFields && !config.createOnly && (
                          <button
                            className="owner-text-button"
                            type="button"
                            disabled={busyId === record.id}
                            onClick={() => openForm(record)}
                          >
                            Modifier
                          </button>
                        )}
                        {canDelete && (
                          <button
                            className="owner-text-button owner-delete-button"
                            type="button"
                            disabled={busyId === record.id}
                            onClick={() => deleteRecord(record)}
                          >
                            Supprimer
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {visibleSelected && (
        <div className="owner-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}>
          <section className="card owner-detail-modal" role="dialog" aria-modal="true" aria-labelledby="owner-detail-title">
            <div className="owner-detail-heading">
              <div>
                <span className="owner-eyebrow">FICHE DÉTAILLÉE</span>
                <h2 id="owner-detail-title">{config.title}</h2>
              </div>
              <button className="owner-modal-close" type="button" onClick={() => setSelected(null)} aria-label="Fermer">×</button>
            </div>
            <dl className="owner-detail-list">
              {Object.entries(visibleSelected).map(([key, value]) => (
                <div key={key}>
                  <dt>{key.replaceAll('_', ' ')}</dt>
                  <dd>{typeof value === 'object' && value !== null
                    ? JSON.stringify(value)
                    : displayValue(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}

      {formOpen && formModule === module && (
        <div className="owner-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !formSaving) setFormOpen(false);
        }}>
          <section className="card owner-detail-modal owner-form-modal" role="dialog" aria-modal="true" aria-labelledby="owner-form-title">
            <div className="owner-detail-heading">
              <div>
                <span className="owner-eyebrow">{formTarget ? 'MODIFICATION' : 'NOUVEL ÉLÉMENT'}</span>
                <h2 id="owner-form-title">{formTarget ? `Modifier · ${config.title}` : `Ajouter · ${config.title}`}</h2>
              </div>
              <button
                className="owner-modal-close"
                type="button"
                onClick={() => setFormOpen(false)}
                disabled={formSaving}
                aria-label="Fermer"
              >
                ×
              </button>
            </div>
            {formLoading ? (
              <div className="owner-empty" role="status">Préparation du formulaire…</div>
            ) : (
              <form className="owner-form" onSubmit={submitForm}>
                <div className="owner-form-grid">
                  {config.formFields.map((field) => (
                    <OwnerFormField
                      key={field.name}
                      field={field}
                      value={formValues[field.name]}
                      options={formReferences[field.name] || []}
                      onChange={(value) =>
                        setFormValues((current) => ({
                          ...current,
                          [field.name]: value,
                        }))
                      }
                    />
                  ))}
                </div>
                {formError && <div className="auth-error" role="alert">{formError}</div>}
                <div className="owner-form-actions">
                  <button className="btn btn-primary" type="submit" disabled={formSaving || !formReady}>
                    {formSaving ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                  <button
                    className="btn btn-secondary"
                    type="button"
                    disabled={formSaving}
                    onClick={() => setFormOpen(false)}
                  >
                    Annuler
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
      {actionFormOpen && actionTarget && actionModule === module && (
        <div className="owner-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && busyId !== actionTarget.record.id) setActionFormOpen(false);
        }}>
          <section className="card owner-detail-modal owner-form-modal" role="dialog" aria-modal="true" aria-labelledby="owner-action-title">
            <div className="owner-detail-heading">
              <div>
                <span className="owner-eyebrow">ACTION · {config.title.toLocaleUpperCase('fr')}</span>
                <h2 id="owner-action-title">{actionTarget.action.label}</h2>
              </div>
              <button
                className="owner-modal-close"
                type="button"
                onClick={() => setActionFormOpen(false)}
                disabled={busyId === actionTarget.record.id}
                aria-label="Fermer"
              >
                ×
              </button>
            </div>
            <form className="owner-form" onSubmit={submitActionForm}>
              <div className="owner-form-grid">
                {actionTarget.action.endpoint === 'receive' ? (
                  actionValues.items.map((item, index) => (
                    <div className="owner-form-field owner-form-wide" key={item.id}>
                      <strong>{displayValue(item.ingredient_name)}</strong>
                      <span>
                        Commandée : {item.quantity_ordered} · Déjà reçue : {item.quantity_received}
                      </span>
                      <label>
                        Quantité reçue maintenant
                        <input
                          type="number"
                          min="0"
                          max={Math.max(0, Number(item.quantity_ordered) - Number(item.quantity_received))}
                          step="0.001"
                          value={item.quantity}
                          onChange={(event) =>
                            setActionValues((current) => ({
                              ...current,
                              items: current.items.map((line, lineIndex) =>
                                lineIndex === index
                                  ? { ...line, quantity: event.target.value }
                                  : line
                              ),
                            }))
                          }
                        />
                      </label>
                      <label>
                        Lot reçu
                        <input
                          value={item.lot_number}
                          onChange={(event) =>
                            setActionValues((current) => ({
                              ...current,
                              items: current.items.map((line, lineIndex) =>
                                lineIndex === index
                                  ? { ...line, lot_number: event.target.value }
                                  : line
                              ),
                            }))
                          }
                        />
                      </label>
                      <label>
                        Date d’expiration
                        <input
                          type="date"
                          value={item.expiry_date}
                          onChange={(event) =>
                            setActionValues((current) => ({
                              ...current,
                              items: current.items.map((line, lineIndex) =>
                                lineIndex === index
                                  ? { ...line, expiry_date: event.target.value }
                                  : line
                              ),
                            }))
                          }
                        />
                      </label>
                    </div>
                  ))
                ) : actionTarget.action.fields.map((field) => (
                  <OwnerFormField
                    key={field.name}
                    field={field}
                    value={actionValues[field.name]}
                    options={[]}
                    onChange={(value) =>
                      setActionValues((current) => ({
                        ...current,
                        [field.name]: value,
                      }))
                    }
                  />
                ))}
              </div>
              {actionError && <div className="auth-error" role="alert">{actionError}</div>}
              <div className="owner-form-actions">
                <button className="btn btn-primary" type="submit" disabled={busyId === actionTarget.record.id}>
                  {busyId === actionTarget.record.id ? 'Traitement…' : 'Confirmer'}
                </button>
                <button
                  className="btn btn-secondary"
                  type="button"
                  disabled={busyId === actionTarget.record.id}
                  onClick={() => setActionFormOpen(false)}
                >
                  Annuler
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export function InventoryManagerModulePage() {
  const { module } = useParams();
  return (
    <BusinessOwnerModulePage
      eyebrow="ESPACE GESTIONNAIRE DE STOCK"
      hiddenDeleteModules={['ingredients', 'suppliers']}
      moduleOverride={module === 'items' ? 'inventory' : module}
    />
  );
}

function OwnerFormField({ field, value, options, onChange }) {
  if (field.type === 'checkbox') {
    return (
      <label className="owner-form-checkbox">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{field.label}</span>
      </label>
    );
  }

  if (field.type === 'localized') {
    return (
      <fieldset className="owner-form-localized">
        <legend>{field.label}{field.required ? ' *' : ''}</legend>
        {[
          ['fr', 'Français'],
          ['ar', 'العربية'],
          ['en', 'English'],
        ].map(([language, label]) => (
          <label className="owner-form-field" key={language}>
            <span>{label}</span>
            <input
              required={field.required && language === 'fr'}
              value={value?.[language] || ''}
              onChange={(event) =>
                onChange({ ...value, [language]: event.target.value })
              }
            />
          </label>
        ))}
      </fieldset>
    );
  }

  const sharedProps = {
    required: Boolean(field.required),
    value: value ?? '',
    onChange: (event) => onChange(event.target.value),
  };

  return (
    <label className={`owner-form-field ${field.type === 'textarea' ? 'owner-form-wide' : ''}`}>
      <span>{field.label}{field.required ? ' *' : ''}</span>
      {field.type === 'textarea' ? (
        <textarea {...sharedProps} rows={3} />
      ) : field.type === 'select' || field.type === 'relation' ? (
        <select {...sharedProps}>
          <option value="">Sélectionner…</option>
          {field.type === 'select'
            ? field.options.map(([optionValue, label]) => (
                <option key={optionValue} value={optionValue}>{label}</option>
              ))
            : options.map((option) => (
                <option key={option.id} value={option.id}>
                  {displayValue(option[field.optionLabel])}
                </option>
              ))}
        </select>
      ) : (
        <input
          {...sharedProps}
          type={field.type || 'text'}
          step={field.step}
          min={field.min}
          max={field.max}
        />
      )}
    </label>
  );
}

function KpiCard({ label, value, detail, icon, tone }) {
  return (
    <article className={`card owner-kpi owner-tone-${tone}`}>
      <div className="owner-kpi-top">
        <span>{label}</span>
        <span className="owner-kpi-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
