import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));

    await TestBed.configureTestingModule({
      imports: [Home],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render all eight departments and corporate sections', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.hero-section h1')?.textContent).toContain('Elevating Football & Sports');
    expect(compiled.querySelector('.hero-bg-img')?.getAttribute('src')).toBe('hero-football.jpg');
    expect(compiled.querySelector('.hero-anim-1')).toBeTruthy();
    expect(compiled.querySelector('#about')).toBeTruthy();
    expect(compiled.querySelector('#departments')).toBeTruthy();
    expect(compiled.querySelectorAll('.department-card').length).toBe(8);
  });

  it('should select a department and ignore out-of-range indexes', () => {
    component.selectDepartment(1);
    expect(component.activeDepartmentIndex()).toBe(1);

    component.selectDepartment(-1);
    expect(component.activeDepartmentIndex()).toBe(1);
  });

  it('should show fallback markup when a department image fails to load', () => {
    component.onImageError('Football Management');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.image-fallback .fallback-code')?.textContent).toBe('01');
  });
});
