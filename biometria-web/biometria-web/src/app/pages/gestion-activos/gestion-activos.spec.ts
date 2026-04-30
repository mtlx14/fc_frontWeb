import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GestionActivos } from './gestion-activos';

describe('GestionActivos', () => {
  let component: GestionActivos;
  let fixture: ComponentFixture<GestionActivos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionActivos],
    }).compileComponents();

    fixture = TestBed.createComponent(GestionActivos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
