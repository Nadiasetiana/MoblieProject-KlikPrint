export interface Product { //satu product
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  thumbnail: string;
}

export interface ProductResponse { //keseluruhan respone API
  products: Product[];
  total: number;
  skip: number;
  limit: number;
}

export interface komputer{
  
}